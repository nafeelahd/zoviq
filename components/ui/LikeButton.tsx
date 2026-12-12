'use client'

import { useEffect, useId, useRef, useState } from 'react'

const PARTICLES = ['#6366F1', '#EC4899', '#F59E0B', '#22D3EE', '#A855F7', '#F43F5E', '#6366F1', '#EC4899']

type LikeButtonProps = {
  liked: boolean
  count: number
  onToggle: () => void
}

/**
 * Like control with a heart beat, a small particle burst when liking and a rolling count.
 * The burst only plays on the user's own action, never on load or refresh.
 */
export default function LikeButton({ liked, count, onToggle }: LikeButtonProps) {
  const [burst, setBurst] = useState(false)
  const [optimistic, setOptimistic] = useState<{ liked: boolean; count: number } | null>(null)
  const gradId = `like-${useId().replace(/:/g, '')}`
  const timer = useRef<ReturnType<typeof setTimeout>>()

  // Server state caught up with the optimistic one: drop the override.
  useEffect(() => { setOptimistic(null) }, [liked, count])
  useEffect(() => () => clearTimeout(timer.current), [])

  const shownLiked = optimistic ? optimistic.liked : liked
  const shownCount = optimistic ? optimistic.count : count

  const handleClick = () => {
    const nextLiked = !shownLiked
    setOptimistic({ liked: nextLiked, count: Math.max(0, shownCount + (nextLiked ? 1 : -1)) })
    if (nextLiked) {
      setBurst(false)
      requestAnimationFrame(() => setBurst(true))
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setBurst(false), 650)
    }
    onToggle()
  }

  return (
    <button type="button" onClick={handleClick} aria-pressed={shownLiked}
      aria-label={shownLiked ? 'Unlike' : 'Like'}
      className={`action-btn like-btn ${shownLiked ? 'liked is-liked' : ''} ${burst ? 'burst' : ''}`}>
      <span className="heart" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill={shownLiked ? `url(#${gradId})` : 'none'} stroke={shownLiked ? 'none' : 'currentColor'} strokeWidth={1.9}>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F43F5E" />
              <stop offset="100%" stopColor="#EC4899" />
            </linearGradient>
          </defs>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 20.5s-7.5-4.6-9.3-9.2C1.5 8.2 3.4 4.5 7 4.5c2 0 3.5 1.1 5 3 1.5-1.9 3-3 5-3 3.6 0 5.5 3.7 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" />
        </svg>
        <span className="ring" />
        {PARTICLES.map((c, i) => (
          <span key={i} className="particle" style={{ '--a': `${i * 45}deg`, '--c': c } as React.CSSProperties} />
        ))}
      </span>
      <span className="count-roll">
        <span key={shownCount}>{shownCount > 0 ? shownCount : 'Like'}</span>
      </span>
    </button>
  )
}
