import {InterleavedBuffer, InterleavedBufferAttribute} from 'three';

export function createMorphBuffer(geometry,length) {
  const first=Object.values(geometry.morphAttributes).flat()[0];
  if(geometry.userData.morphStorage?.shared && first?.isInterleavedBufferAttribute
      && first.data.array.buffer.byteLength===length*4) {
    return new Float32Array(first.data.array.buffer);
  }
  return new Float32Array(length);
}

// Keep CPU access (bounds, raycasts and context restoration) as exact views of
// the renderer's existing float32 texture buffer instead of a second copy.
export function shareMorphStorage(geometry, packed, width, height, count, channels) {
  const vertices=geometry.attributes.position.count;
  const stride=channels*4;
  const offsets={position:0,normal:4,color:8};
  for(const [name,attributes] of Object.entries(geometry.morphAttributes)) {
    if (!(name in offsets) || attributes.length!==count) throw new Error('Unsupported morph storage layout');
    for(const attribute of attributes) {
      if(attribute.count!==vertices || attribute.normalized || attribute.itemSize>4) {
        throw new Error('Unsupported morph attribute');
      }
    }
  }
  for(let layer=0;layer<count;layer++) {
    const array=new Float32Array(packed.buffer,
      packed.byteOffset+layer*width*height*16,vertices*stride);
    const interleaved=new InterleavedBuffer(array,stride);
    for(const [name,attributes] of Object.entries(geometry.morphAttributes)) {
      const original=attributes[layer];
      const attribute=new InterleavedBufferAttribute(interleaved,original.itemSize,offsets[name]);
      attribute.name=original.name;
      attributes[layer]=attribute;
    }
  }
  geometry.userData.morphStorage={shared:true,textureBytes:packed.byteLength,
    logicalAttributeBytes:Object.values(geometry.morphAttributes).flat()
      .reduce((sum,a)=>sum+a.count*a.itemSize*4,0)};
}
