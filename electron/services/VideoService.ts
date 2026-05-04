import { spawn } from 'node:child_process'
import path from 'node:path'

export class VideoService {
  async getMetadata(url: string) {
    return new Promise((resolve, reject) => {
      const process = spawn('yt-dlp', ['--dump-json', url])
      let output = ''
      process.stdout.on('data', (data) => output += data)
      process.on('close', (code) => {
        if (code === 0) resolve(JSON.parse(output))
        else reject(new Error(`yt-dlp failed with code ${code}`))
      })
    })
  }

  async downloadAudio(url: string, outputPath: string) {
    return new Promise((resolve, reject) => {
      // Extract audio only for faster processing
      const args = [
        '-x',
        '--audio-format', 'mp3',
        '-o', outputPath,
        url
      ]
      const process = spawn('yt-dlp', args)
      process.on('close', (code) => {
        if (code === 0) resolve(outputPath)
        else reject(new Error(`yt-dlp audio download failed with code ${code}`))
      })
    })
  }

  async clipVideo(inputPath: string, start: string, duration: string, outputPath: string) {
    return new Promise((resolve, reject) => {
      const args = [
        '-ss', start,
        '-t', duration,
        '-i', inputPath,
        '-c', 'copy', // Fast clipping without re-encoding
        outputPath
      ]
      const process = spawn('ffmpeg', args)
      process.on('close', (code) => {
        if (code === 0) resolve(outputPath)
        else reject(new Error(`ffmpeg clipping failed with code ${code}`))
      })
    })
  }

  async clipVideoFromUrl(url: string, start: string, end: string, outputPath: string) {
    return new Promise((resolve, reject) => {
      // Use yt-dlp to get the stream URL, prioritizing H.264 for compatibility
      const command = `yt-dlp -f "bv[vcodec^=avc]+ba[ext=m4a]/b[ext=mp4]/b" -g "${url}"`
      const { exec } = require('node:child_process')
      
      exec(command, (error: any, stdout: string) => {
        if (error) {
          reject(new Error(`Failed to get stream URL: ${error.message}`))
          return
        }

        const urls = stdout.split('\n').filter(Boolean)
        const videoUrl = urls[0] // Usually first is video+audio or just video
        const audioUrl = urls[1] // Second might be audio

        const args = [
          '-ss', start,
          '-to', end,
          '-i', videoUrl,
        ]

        if (audioUrl) {
          args.push('-ss', start, '-to', end, '-i', audioUrl)
        }

        args.push('-c', 'copy', outputPath)

        const ffmpeg = spawn('ffmpeg', args)
        ffmpeg.on('close', (code) => {
          if (code === 0) resolve(outputPath)
          else reject(new Error(`ffmpeg segment extraction failed with code ${code}`))
        })
      })
    })
  }
}
