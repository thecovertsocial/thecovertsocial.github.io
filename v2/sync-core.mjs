export function canonical(v){return JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x)}
export const tombstone=id=>({id,deleted:true});
export const deleted=x=>x?.deleted===true;
export function decide(local,remote,base){const l=canonical(local),r=canonical(remote),b=canonical(base);if(l===r)return 'same';if(local===undefined)return base===undefined?'pull':'conflict';if(remote===undefined)return base===undefined?'push':'conflict';if(base!==undefined&&l===b)return 'pull';if(base!==undefined&&r===b)return 'push';return 'conflict'}
export function plan(local,remote,base){return [...new Set([...local.keys(),...remote.keys(),...base.keys()])].map(id=>({id,action:decide(local.get(id),remote.get(id),base.get(id))}))}
export function resolve(action,choice,local,remote){if(action!=='conflict')return action;if(choice==='local'&&local!==undefined)return 'push';if(choice==='cloud'&&remote!==undefined)return 'pull';return 'conflict'}
export function withDeletions(records,base){const m=new Map(records.map(b=>[b.id,b]));for(const [id,b] of base)if(!m.has(id))m.set(id,tombstone(id));return m}
export function visible(m){return [...m.values()].filter(b=>!deleted(b))}
