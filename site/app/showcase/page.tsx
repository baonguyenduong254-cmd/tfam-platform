import type { Metadata } from 'next';
import ShowcaseClient from './ShowcaseClient';

export const metadata: Metadata = {
  title: 'Leonardo Studio | Custom Author Platforms',
  description: 'Explore Through Frost and Myth, the living flagship of Leonardo Studio, and find a platform for your own work.',
  alternates: { canonical: '/showcase' },
};

export default function ShowcasePage() {
  return <ShowcaseClient />;
}
