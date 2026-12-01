'use client';

import {motion, useMotionValue, useSpring} from 'motion/react';
import {
  useEffect,
  useRef,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import {computeCardPhysics} from '../../lib/motion/card-physics';
import {IMPERIAL_SPRING} from './ImperialMotion';

type ElementKind = 'a' | 'button' | 'article' | 'div';

type BaseOwnProps<T extends ElementKind> = {
  as?: T;
  maxTilt?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
};

export type ImperialPhysicalCardProps<T extends ElementKind = 'div'> = BaseOwnProps<T> &
  Omit<ComponentPropsWithoutRef<T>, keyof BaseOwnProps<T>>;

const MOTION_ELEMENTS = {
  a: motion.a,
  button: motion.button,
  article: motion.article,
  div: motion.div,
} as const;

/**
 * Physical 3D spring interaction wrapper with zero React re-renders on pointermove.
 * Updates tilt via MotionValue springs and specular glare coordinates directly via CSS vars.
 */
export default function ImperialPhysicalCard<T extends ElementKind = 'div'>({
  as,
  maxTilt = 5.5,
  className = '',
  style,
  children,
  onPointerMove,
  onPointerLeave,
  onPointerEnter,
  ...rest
}: ImperialPhysicalCardProps<T>) {
  const tag = (as || 'div') as ElementKind;
  const Comp = MOTION_ELEMENTS[tag] as typeof motion.div;
  const hostRef = useRef<HTMLElement | null>(null);
  const canTiltRef = useRef(true);
  const tiltScaleRef = useRef(1);

  const rawRx = useMotionValue(0);
  const rawRy = useMotionValue(0);
  const rotateX = useSpring(rawRx, IMPERIAL_SPRING);
  const rotateY = useSpring(rawRy, IMPERIAL_SPRING);

  useEffect(() => {
    const anyHover = matchMedia('(any-hover: hover)');
    const hoverCapable = matchMedia('(hover: hover)');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      canTiltRef.current = anyHover.matches || hoverCapable.matches;
      tiltScaleRef.current = reduce.matches ? 0.55 : 1;
      if (!canTiltRef.current) {
        rawRx.set(0);
        rawRy.set(0);
      }
    };
    sync();
    anyHover.addEventListener?.('change', sync);
    hoverCapable.addEventListener?.('change', sync);
    reduce.addEventListener?.('change', sync);
    return () => {
      anyHover.removeEventListener?.('change', sync);
      hoverCapable.removeEventListener?.('change', sync);
      reduce.removeEventListener?.('change', sync);
    };
  }, [rawRx, rawRy]);

  const handlePointerEnter = (e: ReactPointerEvent<HTMLElement>) => {
    if (canTiltRef.current && e.pointerType !== 'touch') {
      hostRef.current?.style.setProperty('--phys-glare', '1');
    }
    (onPointerEnter as ((ev: ReactPointerEvent<HTMLElement>) => void) | undefined)?.(e);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const el = hostRef.current;
    if (el && canTiltRef.current && e.pointerType !== 'touch') {
      const rect = el.getBoundingClientRect();
      const pose = computeCardPhysics(
        e.clientX - rect.left,
        e.clientY - rect.top,
        rect.width,
        rect.height,
        maxTilt * tiltScaleRef.current,
      );
      rawRx.set(pose.rotateX);
      rawRy.set(pose.rotateY);
      el.style.setProperty('--phys-x', `${pose.glareX.toFixed(1)}%`);
      el.style.setProperty('--phys-y', `${pose.glareY.toFixed(1)}%`);
      el.style.setProperty('--phys-angle', `${pose.edgeAngle}deg`);
      el.style.setProperty('--phys-glare', '1');
    }
    (onPointerMove as ((ev: ReactPointerEvent<HTMLElement>) => void) | undefined)?.(e);
  };

  const handlePointerLeave = (e: ReactPointerEvent<HTMLElement>) => {
    rawRx.set(0);
    rawRy.set(0);
    hostRef.current?.style.setProperty('--phys-glare', '0');
    (onPointerLeave as ((ev: ReactPointerEvent<HTMLElement>) => void) | undefined)?.(e);
  };

  return (
    <Comp
      ref={hostRef as never}
      className={'tfam-phys-card ' + className}
      style={{
        ...style,
        transformPerspective: 920,
        rotateX,
        rotateY,
      }}
      whileTap={{scale: 0.985}}
      transition={{scale: {type: 'spring', stiffness: 420, damping: 30}}}
      onPointerEnter={handlePointerEnter as never}
      onPointerMove={handlePointerMove as never}
      onPointerLeave={handlePointerLeave as never}
      {...(rest as Record<string, unknown>)}
    >
      {children}
      <span className="tfam-phys-glare" aria-hidden="true" />
    </Comp>
  );
}
