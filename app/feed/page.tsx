'use client'

import { useEffect, useState, useRef } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import VideoEditor from '@/components/VideoEditor'
import Stories from '@/components/Stories'
import Navbar from '@/components/Navbar'
import ShareModal from '@/components/ShareModal'
import CameraCapture from '@/components/CameraCapture'
import PostMedia from '@/components/PostMedia'
import { insertNotification } from '@/lib/notifications'
import LikeButton from '@/components/ui/LikeButton'
import { PostSkeleton } from '@/components/ui/Skeletons'

const ActionIcon = ({ d, filled = false }: { d: string; filled?: boolean }) => (
  <svg className="w-5 h-5" viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.9} aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d={d} />
  </svg>
)

const ICON = {
  comment: 'M21 12c0 4.4-4 8-9 8-1.5 0-3-.3-4.2-.9L3 20l1.4-3.7C3.5 15 3 13.6 3 12c0-4.4 4-8 9-8s9 3.6 9 8z',
  save: 'M6 4h12a1 1 0 011 1v15.5l-7-4.5-7 4.5V5a1 1 0 011-1z',
  share: 'M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7M16 6l-4-4-4 4M12 2v13',
  camera: 'M3 8.5A1.5 1.5 0 014.5 7h2.3l1.4-2h7.6l1.4 2h2.3A1.5 1.5 0 0121 8.5v9a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 17.5v-9zM12 16a3.2 3.2 0 100-6.4 3.2 3.2 0 000 6.4z',
  photo: 'M4 5h16a1 1 0 011 1v12a1 1 0 01-1 1H4a1 1 0 01-1-1V6a1 1 0 011-1zm0 11l5-5 4 4 2.5-2.5L21 18M15.5 9.5h.01',
  video: 'M4 6h11a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V7a1 1 0 011-1zm12 4.5l5-3v9l-5-3',
}

type Comment = { id: string; content: string; created_at: string; user_id: string; username?: string; avatar_url?: string | null }
type Post = {
  id: string; content: string; image_url: string | null; video_url: string | null
  created_at: string; user_id: string
  likes: { user_id: string }[]; comments: Comment[]
  username?: string; avatar_url?: string | null
}

export default function FeedPage() {
  const [email, setEmail] = useState('')
  const [userId, setUserId] = useState('')
  const [myProfile, setMyProfile] = useState<{ username: string; avatar_url: string | null } | null>(null)
  const [posts, setPosts] = useState<Post[]>([])
  const [content, setContent] = useState('')
  const [mediaFile, setMediaFile] = useState<File | null>(null)
  const [mediaPreview, setMediaPreview] = useState<string | null>(null)
  const [mediaType, setMediaType] = useState<'image' | 'video' | null>(null)
  const [showVideoEditor, setShowVideoEditor] = useState(false)
  const [videoTrim, setVideoTrim] = useState<{ start: number; end: number } | null>(null)
  const [posting, setPosting] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [openComments, setOpenComments] = useState<string | null>(null)
  const [commentText, setCommentText] = useState('')
  const [shareTarget, setShareTarget] = useState<{ url: string; title: string; type: 'post' | 'profile' | 'story' } | null>(null)
  const [savedPosts, setSavedPosts] = useState<string[]>([])
  const [showCamera, setShowCamera] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const stored = JSON.parse(window.localStorage.getItem('zoviq-saved-posts') || '[]') as string[]
    setSavedPosts(stored)
  }, [])

  useEffect(() => {
    window.localStorage.setItem('zoviq-saved-posts', JSON.stringify(savedPosts))
  }, [savedPosts])

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) { window.location.href = '/auth/login'; return }
      setEmail(data.session.user.email || '')
      setUserId(data.session.user.id)
      fetchMyProfile(data.session.user.id)
      fetchPosts()
    })
  }, [])

  const fetchMyProfile = async (uid: string) => {
    const supabase = createClient()
    const { data } = await supabase.from('profiles').select('username, avatar_url').eq('id', uid).single()
    if (data) setMyProfile(data)
  }

  const fetchPosts = async () => {
    const supabase = createClient()
    const { data } = await supabase
      .from('posts')
      .select('*, likes(user_id), comments(id, content, created_at, user_id)')
      .order('created_at', { ascending: false })
      .limit(50)

    if (!data) { setLoading(false); return }

    // Get profiles for all post authors
    const userIds = Array.from(new Set([
      ...data.map(post => post.user_id),
      ...data.flatMap((post: { comments: { user_id: string }[] }) => post.comments.map((comment: { user_id: string }) => comment.user_id)),
    ]))
    const { data: profiles } = await supabase.from('profiles').select('id, username, avatar_url').in('id', userIds)
    const profileMap = new Map(profiles?.map(profile => [profile.id, profile]) || [])

    setPosts(data.map(post => ({
      ...post,
      username: profileMap.get(post.user_id)?.username || 'user',
      avatar_url: profileMap.get(post.user_id)?.avatar_url || null,
      comments: post.comments.map((comment: Comment) => ({
        ...comment,
        username: profileMap.get(comment.user_id)?.username || 'user',
        avatar_url: profileMap.get(comment.user_id)?.avatar_url || null,
      })),
    })))
    setLoading(false)
  }

  const handleMediaFile = (file?: File) => {
    if (!file) return
    if (file.size > 50 * 1024 * 1024) { setError('Max file size is 50MB.'); return }
    const isVideo = file.type.startsWith('video/')
    setMediaFile(file); setMediaPreview(URL.createObjectURL(file))
    setMediaType(isVideo ? 'video' : 'image'); setError('')
    if (isVideo) setShowVideoEditor(true)
  }

  const handleMediaChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleMediaFile(e.target.files?.[0])
    e.target.value = ''
  }

  const handleVideoEditorDone = (file: File, start: number, end: number) => {
    setMediaFile(file); setVideoTrim({ start, end }); setShowVideoEditor(false)
  }

  const removeMedia = () => {
    setMediaFile(null); setMediaPreview(null); setMediaType(null)
    setVideoTrim(null); setShowVideoEditor(false)
    if (fileRef.current) fileRef.current.value = ''
  }

  const createPost = async () => {
    if (!content.trim() && !mediaFile) return
    setPosting(true); setError('')
    const supabase = createClient()
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) { setPosting(false); return }

    let image_url = null, video_url = null
    if (mediaFile) {
      const ext = mediaFile.name.split('.').pop()
      const path = `${session.user.id}/${Date.now()}.${ext}`
      const { error: uploadError } = await supabase.storage.from('private-posts').upload(path, mediaFile)
      if (uploadError) { setError('Upload failed: ' + uploadError.message); setPosting(false); return }
      if (mediaType === 'video') video_url = `private-posts:${path}`
      else image_url = `private-posts:${path}`
    }

    const { error } = await supabase.from('posts').insert({ content: content.trim(), user_id: session.user.id, image_url, video_url })
    if (error) { setError('Post failed: ' + error.message); setPosting(false); return }
    setContent(''); setMediaFile(null); setMediaPreview(null); setMediaType(null); setVideoTrim(null)
    if (fileRef.current) fileRef.current.value = ''
    setPosting(false); fetchPosts()
  }

  const deletePost = async (id: string) => {
    const supabase = createClient()
    await supabase.from('posts').delete().eq('id', id)
    fetchPosts()
  }

  const toggleLike = async (postId: string, liked: boolean, postOwnerId: string) => {
    const supabase = createClient()
    if (liked) {
      await supabase.from('likes').delete().eq('post_id', postId).eq('user_id', userId)
    } else {
      await supabase.from('likes').insert({ post_id: postId, user_id: userId })
      if (postOwnerId !== userId) {
        await insertNotification(supabase, { user_id: postOwnerId, actor_id: userId, type: 'like', post_id: postId })
      }
    }
    fetchPosts()
  }

  const addComment = async (postId: string, postOwnerId: string) => {
    if (!commentText.trim()) return
    const supabase = createClient()
    await supabase.from('comments').insert({ post_id: postId, user_id: userId, content: commentText.trim() })
    if (postOwnerId !== userId) {
      await insertNotification(supabase, { user_id: postOwnerId, actor_id: userId, type: 'comment', post_id: postId })
    }
    setCommentText(''); fetchPosts()
  }

  const deleteComment = async (commentId: string) => {
    const supabase = createClient()
    await supabase.from('comments').delete().eq('id', commentId)
    fetchPosts()
  }

  const toggleSavePost = (postId: string) => {
    setSavedPosts(prev => prev.includes(postId) ? prev.filter(id => id !== postId) : [postId, ...prev])
  }

  const timeAgo = (date: string) => {
    const s = Math.floor((Date.now() - new Date(date).getTime()) / 1000)
    if (s < 60) return 'just now'
    if (s < 3600) return `${Math.floor(s / 60)}m ago`
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`
    return `${Math.floor(s / 86400)}d ago`
  }

  const Avatar = ({ name, url, size = 9 }: { name: string; url?: string | null; size?: number }) => (
    <div className={`w-${size} h-${size} rounded-full flex items-center justify-center text-white font-bold flex-shrink-0 overflow-hidden`}
      style={{ background: 'linear-gradient(135deg, #6366F1, #EC4899)', fontSize: size > 8 ? '16px' : '12px' }}>
      {url ? <img src={url} alt={name} className="w-full h-full object-cover" /> : name[0]?.toUpperCase()}
    </div>
  )

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      {showVideoEditor && mediaFile && (
        <VideoEditor file={mediaFile} onDone={handleVideoEditorDone} onCancel={removeMedia} />
      )}
      {shareTarget && (
        <ShareModal url={shareTarget.url} title={shareTarget.title} type={shareTarget.type} onClose={() => setShareTarget(null)} />
      )}
      {showCamera && (
        <CameraCapture
          onCapture={file => { setShowCamera(false); handleMediaFile(file) }}
          onClose={() => setShowCamera(false)}
        />
      )}
      <Navbar activePage="feed" />

      <main className="max-w-xl mx-auto py-6 px-4">
        {/* Stories */}
        {userId && <Stories userId={userId} email={email} />}

        {/* Create post */}
        <div className="rounded-2xl border p-5 mb-5 shadow-sm" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
          <div className="flex gap-3 mb-3">
            <Link href="/profile" aria-label="View your profile">
              <Avatar name={myProfile?.username || email} url={myProfile?.avatar_url} size={10} />
            </Link>
            <textarea value={content} onChange={e => setContent(e.target.value)}
              placeholder="What's on your mind?" rows={2} maxLength={500}
              className="flex-1 text-sm resize-none focus:outline-none bg-transparent pt-1"
              style={{ color: 'var(--text)' }} />
          </div>

          {mediaPreview && !showVideoEditor && (
            <div className="relative mt-2 rounded-xl overflow-hidden bg-black mb-3">
              {mediaType === 'video'
                ? <video src={mediaPreview} controls className="w-full max-h-64 rounded-xl" />
                : <img src={mediaPreview} alt="preview" className="w-full max-h-64 object-cover rounded-xl" />
              }
              <button onClick={removeMedia} className="absolute top-2 right-2 bg-black bg-opacity-60 text-white rounded-full w-7 h-7 flex items-center justify-center text-lg">×</button>
              {videoTrim && <div className="absolute bottom-2 left-2 bg-black bg-opacity-60 text-white text-xs px-2 py-1 rounded-lg">✂️ {Math.floor(videoTrim.end - videoTrim.start)}s</div>}
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
            <div className="flex items-center gap-1">
              <button onClick={() => setShowCamera(true)}
                className="composer-chip" aria-label="Open camera"><ActionIcon d={ICON.camera} /><span>Camera</span></button>
              <button onClick={() => { if (fileRef.current) { fileRef.current.accept = 'image/*'; fileRef.current.capture = 'environment'; fileRef.current.click() } }}
                className="composer-chip" aria-label="Add photo"><ActionIcon d={ICON.photo} /><span>Photo</span></button>
              <button onClick={() => { if (fileRef.current) { fileRef.current.accept = 'video/*'; fileRef.current.capture = 'environment'; fileRef.current.click() } }}
                className="composer-chip pink" aria-label="Add video"><ActionIcon d={ICON.video} /><span>Video</span></button>
              <input ref={fileRef} type="file" accept="image/*,video/*" onChange={handleMediaChange} className="hidden" />
              <span className="text-xs ml-1 tabular-nums" style={{ color: content.length > 450 ? '#EC4899' : 'var(--muted)' }}>{content.length}/500</span>
            </div>
            <button onClick={createPost} disabled={posting || (!content.trim() && !mediaFile)}
              className="px-5 py-2 rounded-xl text-sm font-semibold text-white transition disabled:opacity-40 shadow-sm"
              style={{ background: 'linear-gradient(135deg, #6366F1, #EC4899)' }}>
              {posting ? <><span className="spinner mr-2" aria-hidden="true" />Posting</> : 'Post'}
            </button>
          </div>
          {error && <p className="text-red-500 text-xs mt-2">{error}</p>}
        </div>

        {/* Feed */}
        {loading ? (
          <PostSkeleton count={3} />
        ) : posts.length === 0 ? (
          <div className="text-center py-16 rounded-2xl border" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
            <p className="text-4xl mb-3">✨</p>
            <p className="font-semibold" style={{ color: 'var(--text)' }}>No posts yet</p>
            <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>Be the first to share something!</p>
          </div>
        ) : (
          <div className="space-y-4">
            {posts.map(post => {
              const liked = post.likes?.some(l => l.user_id === userId)
              const likeCount = post.likes?.length || 0
              const commentCount = post.comments?.length || 0
              const showComments = openComments === post.id

              return (
                <div key={post.id} className="rounded-2xl border shadow-sm overflow-hidden"
                  style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
                  {/* Header */}
                  <div className="flex items-center justify-between p-4 pb-3">
                    <div className="flex items-center gap-3">
                      <Link href={`/profile/${encodeURIComponent(post.user_id)}`} aria-label={`View ${post.username || 'user'} profile`}>
                        <Avatar name={post.username || 'user'} url={post.avatar_url} size={10} />
                      </Link>
                      <div>
                        <Link href={`/profile/${encodeURIComponent(post.user_id)}`} className="text-sm font-bold hover:underline" style={{ color: 'var(--text)' }}>{post.username || email.split('@')[0]}</Link>
                        <p className="text-xs" style={{ color: 'var(--muted)' }}>{timeAgo(post.created_at)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button onClick={() => setShareTarget({ url: `/feed`, title: `Check out this post on Zoviq!`, type: 'post' })}
                        className="icon-btn !w-8 !h-8" title="Share" aria-label="Share post"><ActionIcon d={ICON.share} /></button>
                      {post.user_id === userId && (
                        <button onClick={() => deletePost(post.id)}
                          className="text-xs px-2 py-1 rounded-lg hover:bg-red-50 hover:text-red-400 transition"
                          style={{ color: 'var(--muted)' }}>delete</button>
                      )}
                    </div>
                  </div>

                  {/* Media */}
                  {post.image_url && <PostMedia src={post.image_url} alt="post" className="w-full max-h-96 object-cover" />}
                  {post.video_url && <PostMedia src={post.video_url} alt="post video" video className="w-full max-h-96 bg-black" />}

                  {/* Content */}
                  {post.content && <p className="text-sm leading-relaxed px-4 pt-3 pb-1" style={{ color: 'var(--text)' }}>{post.content}</p>}

                  {/* Actions */}
                  <div className="flex items-center gap-1 px-3 py-2 mt-1">
                    <LikeButton liked={!!liked} count={likeCount} onToggle={() => toggleLike(post.id, !!liked, post.user_id)} />
                    <button onClick={() => setOpenComments(showComments ? null : post.id)}
                      aria-expanded={showComments}
                      className={`action-btn ${showComments ? 'on' : ''}`}>
                      <ActionIcon d={ICON.comment} />
                      {commentCount > 0 ? commentCount : 'Comment'}
                    </button>
                    <button onClick={() => toggleSavePost(post.id)}
                      aria-pressed={savedPosts.includes(post.id)}
                      className={`action-btn ${savedPosts.includes(post.id) ? 'on saved' : ''}`}>
                      <ActionIcon d={ICON.save} filled={savedPosts.includes(post.id)} />
                      {savedPosts.includes(post.id) ? 'Saved' : 'Save'}
                    </button>
                    <button onClick={() => setShareTarget({ url: `/feed`, title: `Check out this post on Zoviq!`, type: 'post' })}
                      className="action-btn ml-auto">
                      <ActionIcon d={ICON.share} />
                      Share
                    </button>
                  </div>

                  {/* Comments */}
                  {showComments && (
                    <div className="expand"><div>
                    <div className="px-4 pb-4 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
                      {post.comments?.length > 0 && (
                        <div className="space-y-2 mb-3">
                          {post.comments.map(comment => (
                            <div key={comment.id} className="flex items-start gap-2">
                              <Link href={`/profile/${encodeURIComponent(comment.user_id)}`} aria-label={`View commenter profile`}>
                                <Avatar name={comment.username || 'user'} url={comment.avatar_url} size={7} />
                              </Link>
                              <div className="flex-1 rounded-xl px-3 py-2" style={{ background: 'var(--bg)' }}>
                                <Link href={`/profile/${encodeURIComponent(comment.user_id)}`} className="text-xs font-bold mb-0.5 hover:underline block" style={{ color: 'var(--text)' }}>{comment.username || 'user'}</Link>
                                <p className="text-xs" style={{ color: 'var(--sub)' }}>{comment.content}</p>
                              </div>
                              {comment.user_id === userId && (
                                <button onClick={() => deleteComment(comment.id)} className="text-xs mt-2 hover:text-red-400 transition" style={{ color: 'var(--muted)' }}>×</button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="flex gap-2">
                        <input type="text" value={commentText} onChange={e => setCommentText(e.target.value)}
                          onKeyDown={e => e.key === 'Enter' && addComment(post.id, post.user_id)}
                          placeholder="Write a comment..."
                          className="flex-1 text-xs rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-300 border"
                          style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }} />
                        <button onClick={() => addComment(post.id, post.user_id)} disabled={!commentText.trim()}
                          className="text-white text-xs px-3 py-2 rounded-xl disabled:opacity-40 transition"
                          style={{ background: 'linear-gradient(135deg, #6366F1, #EC4899)' }}>Send</button>
                      </div>
                    </div>
                    </div></div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}