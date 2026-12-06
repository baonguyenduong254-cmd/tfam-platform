import type {Metadata} from 'next';
import {assetUrl} from '../../lib/media/asset-url';
import Home from '../page';

const title='Vestigium Collection | Through Frost and Myth';
const description='Explore Maison Vestigium, the illustrated archive of cosmic artifacts from the world of Through Frost and Myth.';
const canonical='/vestigium';

export const metadata:Metadata={
 title,
 description,
 alternates:{canonical},
 openGraph:{title,description,url:canonical,images:[assetUrl('/brand/og-tfam-posters.jpg')]},
};

export default function SectionPage(){return <Home key="vestigium" section="vestigium"/>;}
