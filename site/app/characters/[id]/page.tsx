import type {Metadata} from 'next';
import CharacterProfilePage from '../../components/CharacterProfilePage';

export const metadata:Metadata={
 title:'Character Dossier | Through Frost and Myth',
 description:'Dedicated imperial character dossier, six-pillar evaluation, attire gallery, biography, and bonds in Through Frost and Myth.',
};

export default async function CharacterPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 return <CharacterProfilePage initialId={decodeURIComponent(id)}/>;
}
