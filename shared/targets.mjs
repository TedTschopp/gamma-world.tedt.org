// Resolve only registered identities. Similar titles, a different model of
// the same robot, and an available family page are not equivalent targets.
import {path,scene} from './render.mjs';

export function references(data){
  return [
    ...data.entries.flatMap(e=>e.related.map(r=>r.ref)),
    ...data.encounters.flatMap(s=>s.participants.flatMap(p=>[p.ref,...p.alternatives]))
  ];
}
export function resolveTarget(entries,ref){
  const entry=entries.get(ref.entry);
  if(ref.outside){
    if(ref.anchor||entry&&(!ref.profile||entry.profiles.some(p=>p.anchor===ref.profile||p.sourceId===ref.profile)))
      throw Error('In-scope reference marked as outside: '+ref.entry);
    return null;
  }
  if(!entry||ref.profile&&!ref.anchor||ref.anchor&&!entry.profiles.some(p=>p.anchor===ref.anchor))
    throw Error('Missing exact destination: '+ref.entry+' / '+(ref.anchor||ref.profile));
  return path(entry.id,ref.anchor);
}
export function importReference(entries,ref){
  if(!ref.outside)return resolveTarget(entries,ref);
  const owner=entries.get(ref.entry);
  const match=ref.profile&&owner?.profiles.find(p=>p.sourceId===ref.profile||p.anchor===ref.profile);
  if(owner&&(!ref.profile||match)){
    ref.outside=false;
    if(match)ref.anchor=match.anchor;
    delete ref.profile;
  }
  return resolveTarget(entries,ref);
}
export function campaignLink(data,location){
  const encounter=data.encounters.find(s=>s.id===location.encounter);
  const participant=encounter?.participants.find(p=>p.member===location.member);
  if(!participant||participant.ref.entry!==location.entry||participant.ref.anchor!==location.anchor||participant.ref.outside)
    throw Error('Campaign does not match the recorded participant');
  const entries=new Map(data.entries.map(e=>[e.id,e]));
  return {roster:scene(encounter,participant.member),profile:resolveTarget(entries,participant.ref),count:participant.count};
}
