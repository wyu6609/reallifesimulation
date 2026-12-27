import * as T from 'three';
import {gunzipSync} from 'fflate';

// Quantized Blender vertices become Y-up geometries keyed by scene group.
export function decodeInterior(bytes,groups) {
  const data=bytes[0]===31&&bytes[1]===139?gunzipSync(bytes):bytes, header=new Uint32Array(data.buffer,0,2);
  const [n,m]=header, delta=new Int16Array(data.buffer,8,3*n), normal=new Int8Array(data.buffer,8+6*n,3*n);
  const xyz=new Float32Array(3*n), nrm=new Int8Array(3*n), col=new Uint8Array(3*n), surface=new Uint8Array(3*n);
  const c=8+9*n, f=8+15*n;
  let x=0,y=0,z=0;
  for(let i=0;i<n;i++){
    x=(x+delta[i])<<16>>16; y=(y+delta[i+n])<<16>>16; z=(z+delta[i+n+n])<<16>>16;
    const j=3*i;
    xyz[j]=x/6000;xyz[j+1]=z/6000;xyz[j+2]=-y/6000-4;
    nrm[j]=normal[i];nrm[j+1]=normal[i+2*n];nrm[j+2]=-normal[i+n];
    col[j]=data[c+i];col[j+1]=data[c+n+i];col[j+2]=data[c+n*2+i];
    surface[j]=data[c+n*3+i];surface[j+1]=data[c+n*4+i];surface[j+2]=data[c+n*5+i];
  }
  const geometry={};let first=0,vert=0,prev=0;
  for(const [id,nv,nf] of groups){
    const indices=nv<65536?new Uint16Array(nf):new Uint32Array(nf);
    for(let i=0;i<nf;i++){
      const k=f+first+i, v=data[k]|(data[k+m]<<8)|(data[k+m*2]<<16)|(data[k+m*3]<<24);
      prev+=(v>>>1)^-(v&1);
      indices[i]=prev;
    }
    const g=new T.BufferGeometry();
    function attr(name,array,normalized){g.setAttribute(name,new T.BufferAttribute(array.subarray(3*vert,3*(vert+nv)),3,normalized))}
    attr('position',xyz,false);attr('normal',nrm,true);attr('baked',col,true);attr('surface',surface,false);
    g.setIndex(new T.BufferAttribute(indices,1)); g.computeBoundingSphere();
    geometry[id]=g;vert+=nv;first+=nf;
  }
  if(vert!==n||first!==m||data.length!==f+m*4)throw Error('Geometry was truncated');
  return geometry;
}
