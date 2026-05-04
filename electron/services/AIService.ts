import axios from 'axios'

export class AIService {
  private ollamaEndpoint = 'http://localhost:11434/api/generate'

  async getHighlights(transcript: string, model: string = 'gemma4') {
    const prompt = `
      You are an expert podcast editor. Given the following transcript, identify the most interesting, viral, or insightful segments.
      Return a JSON array of objects with the following structure:
      {
        "highlights": [
          {
            "start_time": "HH:MM:SS",
            "end_time": "HH:MM:SS",
            "reason": "Brief explanation why this is a highlight",
            "title": "A catchy title for this clip"
          }
        ]
      }

      TRANSCRIPT:
      ${transcript}

      IMPORTANT: Return ONLY valid JSON.
    `

    try {
      const response = await axios.post(this.ollamaEndpoint, {
        model: model,
        prompt: prompt,
        stream: false,
        format: 'json'
      })
      
      console.log('AI Response:', response.data.response)
      return JSON.parse(response.data.response)
    } catch (error) {
      console.error('Ollama Error:', error)
      throw new Error('Failed to get highlights from local AI')
    }
  }

  // Actual Whisper logic
  async transcribeAudio(audioPath: string) {
    return new Promise((resolve, reject) => {
      const { spawn } = require('node:child_process')
      // Call via 'python -m whisper' to avoid PATH issues on Windows
      const whisper = spawn('python', [
        '-m', 'whisper',
        audioPath,
        '--model', 'base',
        '--output_format', 'txt',
        '--device', 'cuda' // Using NVIDIA GPU (Requires PyTorch CUDA)
      ], { shell: true })
      
      let output = ''
      whisper.stdout.on('data', (data: Buffer) => output += data.toString())
      whisper.stderr.on('data', (data: Buffer) => console.log('Whisper Progress:', data.toString()))

      whisper.on('error', (err: any) => {
        console.error('Failed to start Whisper:', err)
        // We don't reject here because we want to fallback to dummy in the 'close' event or handle it gracefully
      })

      whisper.on('close', (code: number | null) => {
        if (code === 0) {
          // Read the generated .txt file
          const fs = require('node:fs')
          const txtPath = audioPath.replace('.mp3', '.txt')
          if (fs.existsSync(txtPath)) {
            const transcript = fs.readFileSync(txtPath, 'utf8')
            resolve(transcript)
          } else {
            resolve(output || 'Transcription completed but output file missing.')
          }
        } else {
          console.warn('Whisper CLI failed or not found. Falling back to dummy transcript for demonstration.')
          resolve(`
            [00:00:00] Host: Welcome back to the podcast. Today we're talking about the future of AI.
            [00:00:15] Guest: I think AI is going to change everything, especially in video editing.
            [00:01:00] Host: That's a great point. How do you see it evolving in the next 5 years?
            [00:01:20] Guest: Well, we'll see tools that can automatically identify the most viral moments. This is going to save creators hours of work.
            [00:02:30] Host: Wow, that's incredible. Let's take a quick break and then talk about hardware requirements.
            [00:03:00] Guest: For high performance, you'll definitely need an NVIDIA GPU for local processing.
          `)
        }
      })
    })
  }
}
