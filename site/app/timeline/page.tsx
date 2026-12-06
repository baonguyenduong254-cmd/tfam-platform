import type { Metadata } from 'next';
import TimelineClient from './TimelineClient';

export const metadata: Metadata = {
  title: 'Imperial Timeline | Through Frost and Myth',
  alternates: { canonical: '/timeline' },
};

export default function TimelinePage() {
  return <TimelineClient />;
}
