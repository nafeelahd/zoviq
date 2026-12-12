type BoxProps = { className?: string; style?: React.CSSProperties }

export const SkeletonBox = ({ className = '', style }: BoxProps) => (
  <div className={`skeleton ${className}`} style={style} aria-hidden="true" />
)

const cardStyle = { background: 'var(--card)', borderColor: 'var(--border)' }

/** Placeholder shaped like a feed post: avatar, name, a media block and the action row. */
export function PostSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div role="status" aria-label="Loading posts" className="flex flex-col gap-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton-card rounded-2xl border overflow-hidden" style={{ ...cardStyle, animationDelay: `${i * 80}ms` }}>
          <div className="flex items-center gap-3 p-4">
            <SkeletonBox className="w-10 h-10 !rounded-full" />
            <div className="flex-1 space-y-2">
              <SkeletonBox className="h-3 w-28" />
              <SkeletonBox className="h-2.5 w-16" />
            </div>
          </div>
          {i % 2 === 0 && <SkeletonBox className="h-52 w-full !rounded-none" />}
          <div className="px-4 pt-4 space-y-2">
            <SkeletonBox className="h-3 w-11/12" />
            <SkeletonBox className="h-3 w-3/5" />
          </div>
          <div className="flex gap-3 p-4">
            <SkeletonBox className="h-7 w-16" />
            <SkeletonBox className="h-7 w-20" />
            <SkeletonBox className="h-7 w-16 ml-auto" />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading</span>
    </div>
  )
}

/** Placeholder for list rows such as people, notifications or search results. */
export function RowSkeleton({ count = 5, label = 'Loading' }: { count?: number; label?: string }) {
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-2">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton-card flex items-center gap-3 p-4 rounded-2xl border" style={{ ...cardStyle, animationDelay: `${i * 60}ms` }}>
          <SkeletonBox className="w-10 h-10 !rounded-full flex-shrink-0" />
          <div className="flex-1 space-y-2">
            <SkeletonBox className="h-3" style={{ width: `${55 - (i % 3) * 10}%` }} />
            <SkeletonBox className="h-2.5 w-20" />
          </div>
          <SkeletonBox className="h-8 w-20 !rounded-xl" />
        </div>
      ))}
      <span className="sr-only">{label}</span>
    </div>
  )
}

/** Placeholder for profile pages: cover, avatar, name, stats and a few posts. */
export function ProfileSkeleton() {
  return (
    <div role="status" aria-label="Loading profile" className="max-w-3xl mx-auto py-6 md:py-10 px-4 space-y-6">
      <div className="skeleton-card overflow-hidden rounded-[2rem] border" style={cardStyle}>
        <SkeletonBox className="h-28 md:h-40 w-full !rounded-none" />
        <div className="px-5 pb-6 md:px-8">
          <SkeletonBox className="w-28 h-28 md:w-36 md:h-36 !rounded-full -mt-12 md:-mt-16 border-4" style={{ borderColor: 'var(--surface-solid)' }} />
          <div className="mt-4 space-y-3">
            <SkeletonBox className="h-5 w-44" />
            <SkeletonBox className="h-3 w-64 max-w-full" />
          </div>
          <div className="grid grid-cols-3 gap-3 mt-6">
            <SkeletonBox className="h-16 !rounded-2xl" />
            <SkeletonBox className="h-16 !rounded-2xl" />
            <SkeletonBox className="h-16 !rounded-2xl" />
          </div>
        </div>
      </div>
      <PostSkeleton count={2} />
      <span className="sr-only">Loading profile</span>
    </div>
  )
}
