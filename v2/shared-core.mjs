export const invitePattern=/^[a-f0-9]{48}$/;
export function newCode(random=globalThis.crypto){return Array.from(random.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,'0')).join('')}
export function scopeFor(uid,link){if(!link)return uid;if(typeof link.owner!=='string'||!link.owner||link.owner===uid||!invitePattern.test(link.code))throw Error('Invalid shared collection link');return link.owner}
export function assertJoin(local,personal,linked){if(linked||local.length||personal.some(x=>!x.deleted))throw Error('Join requires an empty, unlinked personal collection. Back up and use a fresh account/device.');}
export function assertScopeChange(cached,next,local,hasBase){if(cached&&cached!==next)throw Error('Collection access changed. This device is locked; contact the collection owner.');if(!cached&&local.length&&!hasBase)throw Error('Cannot merge an existing local collection into a shared vault. Export a backup first.');}
