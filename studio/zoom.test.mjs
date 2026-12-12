import assert from "node:assert/strict";
import {centeredCrop,clampZoom,span} from "./zoom.js";
assert.equal(span({nativeEvent:{touches:[{pageX:4,pageY:4},{pageX:7,pageY:8}]}}),5)
assert.equal(clampZoom(0.7),1)
assert.equal(clampZoom(8),6)
for (const z of [1,1.25,2,3,4.75,6]){
 const c=centeredCrop(3024,4032,z)
 assert.equal(c.width,Math.floor(3024/z))
 assert.equal(c.height,Math.floor(4032/z))
 assert(Math.abs(c.originX+c.width/2-1512)<=.5)
 assert(Math.abs(c.originY+c.height/2-2016)<=.5)
}
console.log('Digital crop and gesture checks passed')
