import { motion } from 'framer-motion'
import type { CSSProperties } from 'react'
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

type Props = {
  title: string
  goal: string
  description: string
}

export function ProjectTitleCenter({ title, goal, description }: Props) {
  const [projectMetaHover, setProjectMetaHover] = useState<{
    x: number
    y: number
  } | null>(null)
  const [projectMetaPinned, setProjectMetaPinned] = useState(false)
  const [anchorTick, setAnchorTick] = useState(0)
  const projectHeadingRef = useRef<HTMLDivElement>(null)
  const projectMetaCardRef = useRef<HTMLDivElement>(null)
  const [pinnedMetaAnchor, setPinnedMetaAnchor] = useState<{
    top: number
    left: number
  } | null>(null)

  useEffect(() => {
    if (!projectMetaPinned)
      return
    function bumpAnchor() {
      setAnchorTick((n) => n + 1)
    }
    window.addEventListener('scroll', bumpAnchor, true)
    window.addEventListener('resize', bumpAnchor)
    return () => {
      window.removeEventListener('scroll', bumpAnchor, true)
      window.removeEventListener('resize', bumpAnchor)
    }
  }, [projectMetaPinned])

  useEffect(() => {
    if (!projectMetaPinned)
      return
    function onDocDown(ev: MouseEvent) {
      const t = ev.target
      if (!(t instanceof Node))
        return
      if (projectHeadingRef.current?.contains(t))
        return
      if (projectMetaCardRef.current?.contains(t))
        return
      setProjectMetaPinned(false)
      setProjectMetaHover(null)
    }
    document.addEventListener('mousedown', onDocDown)
    return () => document.removeEventListener('mousedown', onDocDown)
  }, [projectMetaPinned])

  useLayoutEffect(() => {
    if (!projectMetaPinned)
      return
    const el = projectHeadingRef.current
    if (!el)
      return
    const r = el.getBoundingClientRect()
    setPinnedMetaAnchor({
      top: r.bottom + 10,
      left: r.left + r.width / 2,
    })
  }, [projectMetaPinned, anchorTick, title])

  const showProjectMetaCard =
    projectMetaHover !== null || projectMetaPinned

  const projectMetaCardStyle = useMemo((): CSSProperties => {
    if (projectMetaPinned && pinnedMetaAnchor) {
      return {
        position: 'fixed',
        top: pinnedMetaAnchor.top,
        left: pinnedMetaAnchor.left,
        transform: 'translateX(-50%)',
        zIndex: 85,
        maxWidth: 'min(22rem, calc(100vw - 2rem))',
      }
    }
    if (projectMetaHover) {
      return {
        position: 'fixed',
        left: projectMetaHover.x + 14,
        top: projectMetaHover.y + 12,
        zIndex: 85,
        maxWidth: 'min(22rem, calc(100vw - 2rem))',
      }
    }
    return { display: 'none' }
  }, [projectMetaPinned, projectMetaHover, pinnedMetaAnchor])

  return (
    <>
      <div
        ref={projectHeadingRef}
        className="chrome-project-title-wrap constellation-project-heading--interactive"
      >
        <h1
          className="chrome-project-title constellation-project-title"
          id="chrome-project-title"
          onPointerEnter={(e) => {
            setProjectMetaHover({ x: e.clientX, y: e.clientY })
          }}
          onPointerMove={(e) => {
            const el = e.currentTarget
            if (el.matches(':hover'))
              setProjectMetaHover({ x: e.clientX, y: e.clientY })
          }}
          onPointerLeave={(e) => {
            const next = e.relatedTarget
            if (next instanceof Node && e.currentTarget.contains(next))
              return
            if (!projectMetaPinned)
              setProjectMetaHover(null)
          }}
          onClick={(e) => {
            e.stopPropagation()
            setProjectMetaPinned((p) => !p)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              setProjectMetaPinned((p) => !p)
            }
          }}
          tabIndex={0}
          role="button"
          aria-expanded={projectMetaPinned}
          aria-describedby={
            projectMetaHover !== null || projectMetaPinned
              ? 'chrome-project-meta'
              : undefined
          }
        >
          {title}
        </h1>
      </div>

      {showProjectMetaCard ? (
        <motion.div
          ref={projectMetaCardRef}
          id="chrome-project-meta"
          className="orbit-hover-card constellation-project-meta-card"
          role="tooltip"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.15 }}
          style={projectMetaCardStyle}
        >
          <div className="constellation-project-meta-label">Goal</div>
          <p className="constellation-project-meta-goal">
            {goal?.trim() || 'No goal set yet.'}
          </p>
          <div className="constellation-project-meta-label">Description</div>
          <p className="constellation-project-meta-desc">
            {description?.trim() || 'No description yet.'}
          </p>
          {projectMetaPinned ? (
            <p className="constellation-project-meta-hint">
              Click the title again or click outside to close.
            </p>
          ) : null}
        </motion.div>
      ) : null}
    </>
  )
}
