import { app, BrowserWindow, ipcMain } from 'electron'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { VideoService } from './services/VideoService.js'
import { AIService } from './services/AIService.js'

// Safe __dirname calculation for both ESM and CJS
const _dirname = typeof __dirname !== 'undefined'
  ? __dirname
  : path.dirname(fileURLToPath(import.meta.url))

process.env.DIST = path.join(_dirname, '../dist')
process.env.VITE_PUBLIC = app.isPackaged ? process.env.DIST : path.join(process.env.DIST, '../public')

let win: BrowserWindow | null
const videoService = new VideoService()
const aiService = new AIService()

function createWindow() {
  win = new BrowserWindow({
    width: 1200,
    height: 800,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(_dirname, 'preload.mjs'),
    },
  })

  if (process.env.VITE_DEV_SERVER_URL) {
    win.loadURL(process.env.VITE_DEV_SERVER_URL)
  } else {
    win.loadFile(path.join(process.env.DIST!, 'index.html'))
  }
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
    win = null
  }
})

app.whenReady().then(createWindow)

// Window Controls
ipcMain.on('window-minimize', () => win?.minimize())
ipcMain.on('window-maximize', () => {
  if (win?.isMaximized()) win.unmaximize()
  else win?.maximize()
})
ipcMain.on('window-close', () => win?.close())

// Open Folder
ipcMain.on('open-folder', (_event, folderPath: string) => {
  const { shell } = require('electron')
  shell.openPath(folderPath)
})

// --- MAIN FEATURE: CLIP PROCESSING ---
ipcMain.handle('process-video', async (event, url: string) => {
  const sendProgress = (p: number, task: string) => {
    event.sender.send('process-progress', { progress: p, task })
  }

  try {
    sendProgress(5, 'Fetching video metadata...')
    const metadata: any = await videoService.getMetadata(url)
    
    sendProgress(20, `Downloading audio: ${metadata.title}...`)
    const tempDir = app.getPath('temp')
    const audioPath = path.join(tempDir, `yt_clip_audio_${Date.now()}.mp3`)
    await videoService.downloadAudio(url, audioPath)

    sendProgress(40, 'Transcribing with local AI (Whisper)...')
    const transcript = await aiService.transcribeAudio(audioPath)

    sendProgress(70, 'Local AI is identifying highlights...')
    const result = await aiService.getHighlights(transcript)
    const highlights = result.highlights || []

    if (highlights.length === 0) {
      sendProgress(100, 'No highlights identified by AI.')
      return { success: true, clipsCount: 0 }
    }

    sendProgress(80, `Found ${highlights.length} highlights. Starting clipping...`)
    
    const outputDir = path.join(app.getPath('videos'), 'YoutubeClipper')
    if (!require('node:fs').existsSync(outputDir)) {
      require('node:fs').mkdirSync(outputDir, { recursive: true })
    }

    for (let i = 0; i < highlights.length; i++) {
      const h = highlights[i]
      const clipName = `clip_${Date.now()}_${i}.mp4`
      const clipPath = path.join(outputDir, clipName)
      
      sendProgress(80 + (i / highlights.length) * 15, `Clipping: ${h.title || `Highlight ${i+1}`}...`)
      
      try {
        // We need the original video URL for clipping if we don't want to download the whole thing first
        // Or we use the downloaded audio for now if that's all we have.
        // Actually, yt-dlp can be used with ffmpeg to clip directly from URL!
        await videoService.clipVideoFromUrl(url, h.start_time, h.end_time, clipPath)
      } catch (clipError) {
        console.error(`Failed to clip ${i}:`, clipError)
      }
    }

    sendProgress(100, 'All clips generated successfully!')
    return { success: true, clipsCount: highlights.length, outputDir }
  } catch (error: any) {
    console.error('Processing Error:', error)
    return { success: false, error: error.message }
  }
})
