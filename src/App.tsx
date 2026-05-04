import { useEffect, useState } from 'react'
import { Video, Scissors, Settings, Play, Download, CheckCircle2, AlertCircle, Loader2, X, Minus, Square } from 'lucide-react'

function App() {
  const [url, setUrl] = useState('')
  const [status, setStatus] = useState<'idle' | 'processing' | 'done' | 'error'>('idle')
  const [progress, setProgress] = useState(0)
  const [currentTask, setCurrentTask] = useState('')
  const [clipsCount, setClipsCount] = useState(0)
  const [outputDir, setOutputDir] = useState('')
 
  useEffect(() => {
    // Listen for progress updates from the main process
    const handleProgress = (_event: any, data: { progress: number, task: string }) => {
      setProgress(data.progress)
      setCurrentTask(data.task)
    }

    (window as any).ipcRenderer.on('process-progress', handleProgress)

    return () => {
      (window as any).ipcRenderer.off('process-progress', handleProgress)
    }
  }, [])

  const handleProcess = async () => {
    if (!url) return
    setStatus('processing')
    setProgress(0)
    setOutputDir('')
    
    try {
      const result = await (window as any).ipcRenderer.invoke('process-video', url)
      if (result.success) {
        setStatus('done')
        setClipsCount(result.clipsCount)
        setOutputDir(result.outputDir)
      } else {
        setStatus('error')
        setCurrentTask(`Error: ${result.error}`)
      }
    } catch (error: any) {
      setStatus('error')
      setCurrentTask(`Fatal Error: ${error.message}`)
    }
  }

  return (
    <div className="flex flex-col h-screen text-foreground select-none">
      {/* Title Bar */}
      <div className="draggable flex items-center justify-between px-4 py-2 bg-black border-b border-white/5">
        <div className="flex items-center gap-2">
          <div className="p-1 bg-primary rounded">
            <Scissors className="w-4 h-4 text-primary-foreground" />
          </div>
          <span className="text-xs font-semibold tracking-wider uppercase opacity-70">YouTube Clipper AI</span>
        </div>
        <div className="flex gap-2 no-drag">
          <button 
            onClick={() => (window as any).ipcRenderer.send('window-minimize')}
            className="p-1.5 hover:bg-white/5 rounded transition-colors"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button 
            onClick={() => (window as any).ipcRenderer.send('window-maximize')}
            className="p-1.5 hover:bg-white/5 rounded transition-colors"
          >
            <Square className="w-3 h-3" />
          </button>
          <button 
            onClick={() => (window as any).ipcRenderer.send('window-close')}
            className="p-1.5 hover:bg-red-500/20 hover:text-red-500 rounded transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 p-8 overflow-y-auto bg-background">
        <div className="max-w-2xl mx-auto space-y-8">
          
          {/* Header */}
          <div className="space-y-2 text-center">
            <h1 className="text-4xl font-bold tracking-tight bg-gradient-to-r from-white to-white/40 bg-clip-text text-transparent">
              Auto-Clip Your Podcasts
            </h1>
            <p className="text-white/40">
              Paste a YouTube URL and let AI extract the best moments for you.
            </p>
          </div>

          {/* Input Area */}
          <div className="glass p-6 rounded-2xl space-y-4 shadow-2xl">
            <div className="relative group">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Video className="h-5 w-5 text-white/20 group-focus-within:text-primary transition-colors" />
              </div>
              <input
                type="text"
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full bg-black/40 border border-white/10 rounded-xl py-4 pl-12 pr-4 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all placeholder:text-white/10"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
            </div>
            
            <button
              onClick={handleProcess}
              disabled={status === 'processing' || !url}
              className="w-full bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed text-primary-foreground font-bold py-4 rounded-xl shadow-lg shadow-primary/20 transition-all flex items-center justify-center gap-2 group"
            >
              {status === 'processing' ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <Play className="w-5 h-5 fill-current group-hover:translate-x-0.5 transition-transform" />
                  Extract Highlights
                </>
              )}
            </button>
          </div>

          {/* Progress / Status */}
          {status !== 'idle' && (
            <div className="glass p-6 rounded-2xl animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-3">
                  {status === 'processing' && <Loader2 className="w-5 h-5 animate-spin text-primary" />}
                  {status === 'done' && <CheckCircle2 className="w-5 h-5 text-green-500" />}
                  {status === 'error' && <AlertCircle className="w-5 h-5 text-red-500" />}
                  <span className="font-medium">{currentTask}</span>
                </div>
                <span className="text-xs font-mono opacity-40">{Math.round(progress)}%</span>
              </div>
              
              <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-primary transition-all duration-300 shadow-[0_0_15px_rgba(59,130,246,0.5)]"
                  style={{ width: `${progress}%` }}
                />
              </div>

              {status === 'done' && (
                <div className="mt-6 space-y-6 animate-in zoom-in-95 duration-500 delay-200 fill-mode-both">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-white/5 rounded-xl border border-white/5 hover:border-white/10 transition-colors">
                      <p className="text-xs text-white/40 mb-1">Total Clips</p>
                      <p className="text-2xl font-bold">{clipsCount}</p>
                    </div>
                    <div className="p-4 bg-white/5 rounded-xl border border-white/5 hover:border-white/10 transition-colors">
                      <p className="text-xs text-white/40 mb-1">Status</p>
                      <p className="text-2xl font-bold text-green-500">Ready</p>
                    </div>
                  </div>

                  <button
                    onClick={() => (window as any).ipcRenderer.send('open-folder', outputDir)}
                    className="w-full py-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl flex items-center justify-center gap-3 transition-all group"
                  >
                    <Download className="w-5 h-5 group-hover:translate-y-0.5 transition-transform" />
                    <span>Open Clips Folder</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Settings Shortcut */}
          <div className="flex justify-center gap-8 opacity-40 text-xs uppercase tracking-widest font-semibold">
            <button className="flex items-center gap-2 hover:opacity-100 transition-opacity">
              <Download className="w-4 h-4" /> Export Settings
            </button>
            <button className="flex items-center gap-2 hover:opacity-100 transition-opacity">
              <Settings className="w-4 h-4" /> AI Configuration
            </button>
          </div>

        </div>
      </main>

      {/* Background Glow */}
      <div className="fixed -top-[10%] -left-[10%] w-[40%] h-[40%] bg-primary/10 blur-[120px] rounded-full pointer-events-none" />
      <div className="fixed -bottom-[10%] -right-[10%] w-[40%] h-[40%] bg-primary/5 blur-[120px] rounded-full pointer-events-none" />
    </div>
  )
}

export default App
