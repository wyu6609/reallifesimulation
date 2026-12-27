import * as T from 'three'

// Both panes face west. A virtual camera looks west from behind each mirror.
// The frustum begins at the glass and spans only its physical edges. This
// excludes the wall behind it and keeps the full texture on the visible pane.
export function mirrorFrustum(camera,bounds,eye) {
  const {min,max}=bounds
  const depth = min.x-eye.x
  if(depth<.01)return false
  camera.position.set(min.x+depth,eye.y,eye.z)
  camera.rotation.set(0,Math.PI/2,0)
  camera.near=depth+.002
  camera.far=depth+12
  const k=camera.near/depth
  camera.projectionMatrix.makePerspective((eye.z-max.z)*k,(eye.z-min.z)*k,
    (max.y-eye.y)*k,(min.y-eye.y)*k,camera.near,camera.far)
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  return true
}

export function createMirror(mesh) {
  const geometry=mesh.geometry
  geometry.computeBoundingBox()
  const box=geometry.boundingBox
  const {min,max}=box
  const points=geometry.attributes.position
  const uv=new T.BufferAttribute(new Float32Array(points.count*2),2)
  for(let i=0;i<points.count;i++)
    uv.setXY(i,(max.z-points.getZ(i))/(max.z-min.z),(points.getY(i)-min.y)/(max.y-min.y))
  geometry.setAttribute('uv',uv)
  const target=new T.WebGLRenderTarget(1,1)
  const camera=new T.PerspectiveCamera()
  camera.layers.enable(1)
  const prevEye=new T.Vector3(Infinity,0,0)
  const prevView=new T.Quaternion()
  // Room colours are already encoded by the baked scene shader.
  mesh.material=new T.ShaderMaterial({
    uniforms:{reflection:{value:target.texture}},
    vertexShader:'varying vec2 coord; void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform sampler2D reflection; varying vec2 coord; void main(){gl_FragColor=vec4(texture2D(reflection,coord).rgb*vec3(.933,.969,.953)+vec3(.012,.017,.018),1.);}'
  })
  function resize(tier){
    const h=[208,278,388,514][tier]
    target.setSize(Math.round(h*(max.z-min.z)/(max.y-min.y)),h)
    prevEye.x=Infinity
  }
  function draw(renderer,scene,view,frustum,possible,refresh) {
    const eye=view.position
    if(!possible||eye.x>=min.x-.01||!frustum.intersectsBox(box))return false
    if(!refresh && prevEye.equals(eye)&&prevView.equals(view.quaternion))return true
    prevEye.copy(eye)
    prevView.copy(view.quaternion)
    mirrorFrustum(camera,box,eye)
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    return true
  }
  return {resize,draw}
}
