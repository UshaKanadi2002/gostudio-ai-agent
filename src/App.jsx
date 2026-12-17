
import { useState, useEffect, useRef } from 'react'
import './App.css'

// const API_URL = 'http://localhost:5000'

const API_URL = "https://gostudio-ai-agent.onrender.com";

function App() {
  const [prompt, setPrompt] = useState('')
  const [mode, setMode] = useState('Image')
  const [messages, setMessages] = useState([])
  const [backendStatus, setBackendStatus] = useState('Connecting...')
  const [isGenerating, setIsGenerating] = useState(false)
  const [activeView, setActiveView] = useState('creative')

  // Authentication
  const [authToken, setAuthToken] = useState(
    () => sessionStorage.getItem('sia_token') || ''
  )
  const [authUser, setAuthUser] = useState(null)
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [authMode, setAuthMode] = useState('login')
  const [authName, setAuthName] = useState('')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authError, setAuthError] = useState('')
  const [authLoading, setAuthLoading] = useState(false)

  const [historyItems, setHistoryItems] = useState([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState('')

  const [selectedFile, setSelectedFile] = useState(null)
  const [selectedImageUrl, setSelectedImageUrl] = useState('')
  const [filePreview, setFilePreview] = useState('')

  const fileInputRef = useRef(null)

  // Handle login and registration
  const handleAuthSubmit = async (event) => {
    event.preventDefault()
    setAuthError('')
    setAuthLoading(true)

    try {
      const isRegistering = authMode === 'register'

      const response = await fetch(
        `${API_URL}/api/${isRegistering ? 'register' : 'login'}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(
            isRegistering
              ? {
                  name: authName,
                  email: authEmail,
                  password: authPassword,
                }
              : {
                  email: authEmail,
                  username: authEmail,
                  password: authPassword,
                }
          ),
        }
      )

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Authentication failed.')
      }

      sessionStorage.setItem('sia_token', data.token)
      setAuthToken(data.token)
      setAuthUser(data.user)
      setShowAuthModal(false)

      setAuthName('')
      setAuthEmail('')
      setAuthPassword('')
      setAuthError('')
    } catch (error) {
      setAuthError(error.message || 'Something went wrong.')
    } finally {
      setAuthLoading(false)
    }
  }

  // Open login modal
const openLogin = () => {
  setAuthMode('login')
  setAuthError('')
  setShowAuthModal(true)
}

// Log out
const handleLogout = () => {
  sessionStorage.removeItem('sia_token')
  setAuthToken('')
  setAuthUser(null)
  setHistoryItems([])
  setMessages([])
  setPrompt('')
  setActiveView('creative')
}

  // Backend connection
  useEffect(() => {
    fetch(`${API_URL}/api/status`)
      .then((response) => {
        if (!response.ok) throw new Error('Backend connection failed')
        return response.json()
      })
      .then((data) => {
        setBackendStatus(data.success ? 'Backend connected' : 'Connection failed')
      })
      .catch(() => setBackendStatus('Backend disconnected'))
  }, [])

  // Preview uploaded image
  useEffect(() => {
    if (!selectedFile) {
      setFilePreview('')
      return
    }

    const previewUrl = URL.createObjectURL(selectedFile)
    setFilePreview(previewUrl)

    return () => URL.revokeObjectURL(previewUrl)
  }, [selectedFile])

  const examples = [
    'Create a cinematic product photograph of a luxury perfume bottle',
    'Generate a futuristic city at sunset',
    'Design a minimalist fashion campaign poster',
    'Create a magical fantasy landscape'
  ]

  const clearSelectedImage = () => {
    setSelectedFile(null)
    setSelectedImageUrl('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const chooseFile = (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      alert('Please select an image file.')
      event.target.value = ''
      return
    }

    if (file.size > 10 * 1024 * 1024) {
      alert('Image size must be less than 10 MB.')
      event.target.value = ''
      return
    }

    setSelectedFile(file)
    setSelectedImageUrl('')
    setActiveView('creative')
  }

  // Load MongoDB history
  const handleHistory = async () => {
    if (isGenerating) return

    if (!authToken) {
      setAuthMode('login')
      setShowAuthModal(true)
      return
    }

    setActiveView('history')
    setHistoryLoading(true)
    setHistoryError('')

    try {
      const response = await fetch(`${API_URL}/api/history`, {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Unable to load history.')
      }

      setHistoryItems(data.history || [])
    } catch (error) {
      setHistoryError(error.message || 'Could not load history.')
    } finally {
      setHistoryLoading(false)
    }
  }

  // Open saved creation
  const openHistoryItem = (item) => {
    setMessages([
      {
        type: 'user',
        text: item.prompt,
        mode: item.mode
      },
      {
        type: 'assistant',
        text: item.output || 'Your creation is ready.',
        images: item.images || [],
        videos: item.videos || [],
        status: item.status
      }
    ])

    clearSelectedImage()
    setActiveView('creative')
  }

  // Edit an image generated in chat
  const startEditing = (imageUrl) => {
    clearSelectedImage()
    setSelectedImageUrl(imageUrl)
    setMode('Image')
    setPrompt('')
    setActiveView('creative')
  }

  // New creation
  const handleNewChat = () => {
    if (isGenerating) return

    setMessages([])
    setPrompt('')
    clearSelectedImage()
    setActiveView('creative')
  }

  
// Refresh history after saving
const refreshHistory = async () => {
  try {
    const response = await fetch(`${API_URL}/api/history`, {
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
    })

    const data = await response.json()

    if (response.ok && data.success) {
      setHistoryItems(data.history || [])
    }
  } catch (error) {
    console.error('History refresh failed:', error)
  }
}


  // Generate image, edit image or generate video
  const handleSubmit = async (event) => {
    event.preventDefault()

    const userPrompt = prompt.trim()

    if (!userPrompt || isGenerating) return

    // Require login before creating content
    if (!authToken) {
      setAuthMode('login')
      setShowAuthModal(true)
      return
    }

    if (backendStatus !== 'Backend connected') {
      setMessages((previous) => [
        ...previous,
        {
          type: 'error',
          text: 'Backend is not connected. Please check your server.'
        }
      ])
      return
    }

    const isEditing = mode === 'Image' &&
      (selectedFile || selectedImageUrl)

    const isImageToVideo = mode === 'Video' &&
      (selectedFile || selectedImageUrl)

    let requestUrl = `${API_URL}/api/generate`

    if (isEditing) {
      requestUrl = `${API_URL}/api/edit`
    }

    const actionText = isEditing
      ? 'Editing your image...'
      : isImageToVideo
        ? 'Turning your image into a video...'
        : mode === 'Video'
          ? 'Creating your video...'
          : 'Creating your image...'

    const userMessage = {
      type: 'user',
      text: userPrompt,
      mode: isEditing ? 'Image edit' : mode
    }

    setActiveView('creative')
    setMessages((previous) => [
      ...previous,
      userMessage,
      { type: 'loading', text: actionText }
    ])

    setPrompt('')
    setIsGenerating(true)

    try {
      let requestBody
      const needsUpload = Boolean(selectedFile)

      if (needsUpload) {
        requestBody = new FormData()
        requestBody.append('prompt', userPrompt)
        requestBody.append('image', selectedFile)

        if (mode === 'Video') {
          requestBody.append('mode', 'Video')
        }
      } else {
        requestBody = JSON.stringify({
          prompt: userPrompt,
          mode,
          ...(selectedImageUrl ? { imageUrl: selectedImageUrl } : {})
        })
      }

      const response = await fetch(requestUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${authToken}`,
        ...(needsUpload ? {} : {
          'Content-Type': 'application/json',
        }),
      },
      body: requestBody
    })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.error || data.message || 'Request failed.')
      }

      const images = data.images ||
        (Array.isArray(data.artifacts)
          ? data.artifacts.flatMap((artifact) => {
              if (artifact.media_type !== 'image') return []

              return (artifact.files || [])
                .filter((file) => file.mime_type?.startsWith('image/'))
                .map((file) => file.url)
                .filter(Boolean)
            })
          : [])

      const videos = data.videos || []

      const assistantMessage = {
        type: 'assistant',
        text: data.output || 'Your creation is ready!',
        images,
        videos,
        status: data.status
      }

      setMessages((previous) => [
        ...previous.filter((message) => message.type !== 'loading'),
        assistantMessage
      ])

      clearSelectedImage()

      if (data.historySaved) {
        await refreshHistory()
      }

    } catch (error) {
      console.error('Creation error:', error)

      setMessages((previous) => [
        ...previous.filter((message) => message.type !== 'loading'),
        {
          type: 'error',
          text: error.message || 'Something went wrong.'
        }
      ])
    } finally {
      setIsGenerating(false)
    }
  }

  const composerPlaceholder = mode === 'Video'
    ? selectedFile || selectedImageUrl
      ? 'Describe how you want this image to move...'
      : 'Describe the video you want to create...'
    : selectedFile || selectedImageUrl
      ? 'Describe how you want to edit this image...'
      : 'Describe what you want to create...'

  return (
    <div className="app-container">

      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">✦</div>
          <span>Sia<span className="brand-highlight">AI</span></span>
        </div>

        <button
          className="new-chat"
          onClick={handleNewChat}
          disabled={isGenerating}
        >
          <span>＋</span> New creation
        </button>

        <div className="sidebar-section">
          <p className="sidebar-label">WORKSPACE</p>

          <div
            className={`sidebar-link ${activeView === 'creative' ? 'active' : ''}`}
            onClick={() => setActiveView('creative')}
            role="button"
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key === 'Enter') setActiveView('creative')
            }}
          >
            <span>✧</span> Creative Agent
          </div>

          <div
            className={`sidebar-link ${activeView === 'history' ? 'active' : ''}`}
            onClick={handleHistory}
            role="button"
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key === 'Enter') handleHistory()
            }}
          >
            <span>◷</span> History
          </div>
        </div>

        <div className="sidebar-bottom">
        <div className="profile">
          <div className="avatar">
            {authUser?.name?.charAt(0).toUpperCase() || 'U'}
          </div>

          <div className="profile-info">
            <strong>
              {authToken
                ? authUser?.name || 'Demo User'
                : 'Guest User'}
            </strong>
            <small>
              {authToken ? 'Signed in' : 'Creative Studio'}
            </small>
          </div>
        </div>

        {!authToken ? (
          <button
            className="sidebar-auth-button"
            onClick={openLogin}
          >
            Log in / Sign up
          </button>
        ) : (
          <button
            className="sidebar-auth-button"
            onClick={handleLogout}
          >
            Log out
          </button>
        )}
      </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="main-content">

        <header className="topbar">
          <div>
            <span className="breadcrumb">Workspace /</span>
            <strong>
              {activeView === 'history' ? ' History' : ' Creative Agent'}
            </strong>
          </div>

          <div className="agent-status">
            <span className="status-dot"></span>
            {backendStatus}
          </div>
        </header>

        <section className="workspace">

          {/* HISTORY */}
          {activeView === 'history' ? (
            <div className="conversation">
              <h2>Creation History</h2>

              {historyLoading ? (
                <p>Loading your saved creations...</p>
              ) : historyError ? (
                <p className="error-text">{historyError}</p>
              ) : historyItems.length === 0 ? (
                <p>No saved creations yet. Your generated images and videos will appear here.</p>
              ) : (
                <div className="history-grid">
                  {historyItems.map((item) => (
                    <button
                      key={item._id}
                      className="history-card"
                      onClick={() => openHistoryItem(item)}
                    >
                      <span className="history-mode">
                        {item.mode || 'Creation'}
                      </span>

                      {item.images?.[0] && (
                        <img
                          src={item.images[0]}
                          alt="Saved creation"
                        />
                      )}

                      {!item.images?.length && item.videos?.[0] && (
                        <video
                          src={item.videos[0]}
                          muted
                          playsInline
                        />
                      )}

                      <span className="history-prompt">{item.prompt}</span>

                      <small>
                        {item.createdAt
                          ? new Date(item.createdAt).toLocaleString()
                          : ''}
                      </small>
                    </button>
                  ))}
                </div>
              )}
            </div>

          ) : messages.length === 0 ? (

            /* WELCOME SCREEN */
            <div className="welcome-section">
              <div className="welcome-icon">✦</div>

              <p className="eyebrow">YOUR AI CREATIVE STUDIO</p>

              <h1>
                Imagine it.<br />
                <span>Let's create it.</span>
              </h1>

              <p className="welcome-description">
                Turn your ideas into stunning images and videos.
                Describe your vision and let your creative agent help.
              </p>

              <div className="examples">
                <p className="example-heading">GET INSPIRED</p>

                <div className="example-grid">
                  {examples.map((example, index) => (
                    <button
                      key={index}
                      className="example-card"
                      onClick={() => setPrompt(example)}
                    >
                      <span className="example-number">0{index + 1}</span>
                      <span>{example}</span>
                      <span className="example-arrow">↗</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

          ) : (

            /* CONVERSATION */
            <div className="conversation">
              {messages.map((message, index) => (
                <div key={index}>

                  {message.type === 'user' && (
                    <div className="user-message">
                      <span className="message-mode">
                        {message.mode} request
                      </span>
                      <p>{message.text}</p>
                    </div>
                  )}

                  {message.type === 'loading' && (
                    <div className="connection-notice loading-notice">
                      <span>✦</span>
                      {message.text}
                    </div>
                  )}

                  {message.type === 'assistant' && (
                    <div className="connection-notice">
                      <span>✦</span>
                      <p>{message.text}</p>

                      {message.images?.map((url, imageIndex) => (
                        <div className="media-result" key={imageIndex}>
                          <img
                            src={url}
                            alt="AI generated result"
                          />

                          <button
                            className="edit-image-button"
                            onClick={() => startEditing(url)}
                            disabled={isGenerating}
                          >
                            ✎ Edit image
                          </button>
                        </div>
                      ))}

                      {message.videos?.map((url, videoIndex) => (
                        <div className="media-result" key={videoIndex}>
                          <video
                            src={url}
                            controls
                            playsInline
                            preload="metadata"
                          />
                          <a
                            className="download-link"
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Download video ↗
                          </a>
                        </div>
                      ))}

                      {!message.images?.length &&
                        !message.videos?.length && (
                          <p>No media was returned. Please check the model response.</p>
                        )}
                    </div>
                  )}

                  {message.type === 'error' && (
                    <div className="connection-notice error-notice">
                      <span>⚠</span>
                      {message.text}
                    </div>
                  )}

                </div>
              ))}
            </div>
          )}

        </section>

        {/* COMPOSER */}
        {activeView !== 'history' && (
          <footer className="composer-area">

            {selectedFile && (
                        
          <div className="attachment-preview">
            <img src={filePreview} alt="Selected upload" />

            <div>
              <strong>{selectedFile.name}</strong>
              <small>Image selected</small>
            </div>

            <button
              type="button"
              className="edit-upload-button"
              onClick={() => {
                setMode('Image');
                setPrompt('');
              }}
            >
              Edit Image
            </button>

            <button
            type="button"
            className="remove-upload-button"
            onClick={clearSelectedImage}
            aria-label="Remove selected image"
            >
            ✕
          </button>
          </div>

            )}

            {selectedImageUrl && (
              <div className="attachment-preview">
                <img src={selectedImageUrl} alt="Selected generated image" />
                <div>
                  <strong>Selected generated image</strong>
                  <small>
                    {mode === 'Video' ? 'Ready for animation' : 'Ready for editing'}
                  </small>
                </div>
                <button
                  type="button"
                  onClick={clearSelectedImage}
                  aria-label="Remove selected image"
                >
                  ✕
                </button>
              </div>
            )}

            <form className="prompt-box" onSubmit={handleSubmit}>
              <textarea
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                placeholder={composerPlaceholder}
                rows={2}
                disabled={isGenerating}
              />

              <div className="composer-actions">

                <div className="mode-selector">
                  <button
                    type="button"
                    className={mode === 'Image' ? 'mode active-mode' : 'mode'}
                    onClick={() => setMode('Image')}
                    disabled={isGenerating}
                  >
                    ◈ Image
                  </button>

                  <button
                    type="button"
                    className={mode === 'Video' ? 'mode active-mode' : 'mode'}
                    onClick={() => setMode('Video')}
                    disabled={isGenerating}
                  >
                    ▷ Video
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/bmp"
                    onChange={chooseFile}
                    hidden
                  />

                  <button
                    type="button"
                    className="mode upload-button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isGenerating}
                  >
                    ＋ Upload
                  </button>
                </div>

                <button
                  type="submit"
                  className="send-button"
                  disabled={!prompt.trim() || isGenerating}
                  aria-label="Submit creation"
                >
                  {isGenerating ? '…' : '↑'}
                </button>
              </div>

              <div className="action-hint">
                {mode === 'Image'
                  ? selectedFile || selectedImageUrl
                    ? 'Your image will be edited'
                    : 'Text-to-image generation'
                  : selectedFile || selectedImageUrl
                    ? 'Image-to-video generation'
                    : 'Text-to-video generation'}
              </div>
            </form>

            <p className="composer-caption">
              AI-generated content may need review. Be as descriptive as you like.
            </p>
          </footer>
        )}

      </main>

      {/* LOGIN AND REGISTRATION MODAL */}
      {showAuthModal && (
        <div className="auth-overlay">
          <div className="auth-modal">
            <button
              type="button"
              className="auth-close"
              onClick={() => setShowAuthModal(false)}
            >
              ✕
            </button>

            <div className="auth-icon">✦</div>

            <h2>
              {authMode === 'login' ? 'Welcome back' : 'Create your account'}
            </h2>

            <p>
              {authMode === 'login'
                ? 'Log in to continue creating with SiaAI.'
                : 'Join SiaAI and bring your creative ideas to life.'}
            </p>

            <form onSubmit={handleAuthSubmit}>
              {authMode === 'register' && (
                <input
                  type="text"
                  placeholder="Your name"
                  value={authName}
                  onChange={(event) => setAuthName(event.target.value)}
                  required
                />
              )}

              <input
                type="text"
                placeholder={
                  authMode === 'login'
                    ? 'Email or demo username'
                    : 'Email address'
                }
                value={authEmail}
                onChange={(event) => setAuthEmail(event.target.value)}
                required
              />

              <input
                type="password"
                placeholder="Password"
                value={authPassword}
                onChange={(event) => setAuthPassword(event.target.value)}
                required
              />

              {authError && (
                <p className="auth-error">{authError}</p>
              )}

              <button
                type="submit"
                className="auth-submit"
                disabled={authLoading}
              >
                {authLoading
                  ? 'Please wait...'
                  : authMode === 'login'
                    ? 'Log in'
                    : 'Create account'}
              </button>
            </form>

            <div className="auth-switch">
              {authMode === 'login'
                ? "Don't have an account?"
                : 'Already have an account?'}

              <button
                type="button"
                onClick={() => {
                  setAuthMode(authMode === 'login' ? 'register' : 'login')
                  setAuthError('')
                }}
              >
                {authMode === 'login' ? 'Sign up' : 'Log in'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}

export default App 