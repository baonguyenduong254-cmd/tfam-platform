'use client';
import ImperialAmbientShader from './ImperialAmbientShader';

/** Unified GPU volumetric mist & particle shader for Faction Overview backgrounds. */
export default function OverviewAtmosphere({factionId}:{factionId:string}){
 return <ImperialAmbientShader variant="faction" factionId={factionId} className="empire-glsl-atmosphere" />;
}
