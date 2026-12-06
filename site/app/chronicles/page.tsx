import type {Metadata} from 'next';
import {assetUrl} from '../../lib/media/asset-url';
import Home from '../page';

const title='Chronicles | Through Frost and Myth';
const description='Browse the story arcs and find your next chapter in the English edition of Through Frost and Myth.';
const canonical='/chronicles';

export const metadata:Metadata={
 title,
 description,
 alternates:{canonical},
 openGraph:{title,description,url:canonical,images:[assetUrl('/brand/og-tfam-posters.jpg')]},
};

export default function SectionPage(){return <Home key="chronicles" section="reader"/>;}
