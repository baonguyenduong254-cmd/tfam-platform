'use client';
import ImperialAmbientShader from './ImperialAmbientShader';

/** Unified GPU volumetric mist & particle shader for world, archive, and reader sections. */
export default function ExperienceAtmosphere({variant='world'}:{variant?:'world'|'archive'|'reader'}){
 return <ImperialAmbientShader variant={variant} className={'experience-atmosphere atmosphere-'+variant} />;
}
