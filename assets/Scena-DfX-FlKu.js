import{C as e,S as t,_ as n,a as r,b as i,c as a,d as o,f as s,g as c,h as l,i as u,l as d,m as f,n as p,o as m,p as h,r as g,s as _,t as v,u as y,v as b,w as x,x as S,y as C}from"./react-three-fiber.esm-DIhCRNoH.js";import{C as ee,b as te,f as ne,g as re,i as ie,m as ae,p as oe,v as se}from"./index-f-ejP3oR.js";var w=ee(te(),1);r.line={worldUnits:{value:1},linewidth:{value:1},resolution:{value:new S},dashOffset:{value:0},dashScale:{value:1},dashSize:{value:1},gapSize:{value:1}},u.line={uniforms:i.merge([r.common,r.fog,r.line]),vertexShader:`
		#include <common>
		#include <color_pars_vertex>
		#include <fog_pars_vertex>
		#include <logdepthbuf_pars_vertex>
		#include <clipping_planes_pars_vertex>

		uniform float linewidth;
		uniform vec2 resolution;

		attribute vec3 instanceStart;
		attribute vec3 instanceEnd;

		attribute vec3 instanceColorStart;
		attribute vec3 instanceColorEnd;

		#ifdef WORLD_UNITS

			varying vec4 worldPos;
			varying vec3 worldStart;
			varying vec3 worldEnd;

			#ifdef USE_DASH

				varying vec2 vUv;

			#endif

		#else

			varying vec2 vUv;

		#endif

		#ifdef USE_DASH

			uniform float dashScale;
			attribute float instanceDistanceStart;
			attribute float instanceDistanceEnd;
			varying float vLineDistance;

		#endif

		float trimSegmentAlpha( const in vec4 start, const in vec4 end ) {

			// compute the interpolation factor needed to trim the segment so it terminates
			// between the camera plane and the near plane

			// conservative estimate of the near plane
			float a = projectionMatrix[ 2 ][ 2 ]; // 3nd entry in 3th column
			float b = projectionMatrix[ 3 ][ 2 ]; // 3nd entry in 4th column

			// we need different nearEstimate formula for reversed and default depth buffer
			// a is positive with a reversed depth buffer so it can be used for controlling the code flow
			float nearEstimate = ( a > 0.0 ) ? ( - b / ( a + 1.0 ) ) : ( - 0.5 * b / a );

			return ( nearEstimate - start.z ) / ( end.z - start.z );

		}

		void main() {

			#ifdef USE_COLOR

				vColor.xyz = ( position.y < 0.5 ) ? instanceColorStart : instanceColorEnd;

			#endif

			float aspect = resolution.x / resolution.y;

			// camera space
			vec4 start = modelViewMatrix * vec4( instanceStart, 1.0 );
			vec4 end = modelViewMatrix * vec4( instanceEnd, 1.0 );

			#ifdef USE_DASH

				float lineDistanceStart = dashScale * instanceDistanceStart;
				float lineDistanceEnd = dashScale * instanceDistanceEnd;

			#endif

			#ifdef WORLD_UNITS

				worldStart = start.xyz;
				worldEnd = end.xyz;

			#else

				vUv = uv;

			#endif

			// special case for perspective projection, and segments that terminate either in, or behind, the camera plane
			// clearly the gpu firmware has a way of addressing this issue when projecting into ndc space
			// but we need to perform ndc-space calculations in the shader, so we must address this issue directly
			// perhaps there is a more elegant solution -- WestLangley

			bool perspective = ( projectionMatrix[ 2 ][ 3 ] == - 1.0 ); // 4th entry in the 3rd column

			if ( perspective ) {

				if ( start.z < 0.0 && end.z >= 0.0 ) {

					float alpha = trimSegmentAlpha( start, end );
					end.xyz = mix( start.xyz, end.xyz, alpha );

					#ifdef USE_DASH

						lineDistanceEnd = mix( lineDistanceStart, lineDistanceEnd, alpha );

					#endif

				} else if ( end.z < 0.0 && start.z >= 0.0 ) {

					float alpha = trimSegmentAlpha( end, start );
					start.xyz = mix( end.xyz, start.xyz, alpha );

					#ifdef USE_DASH

						lineDistanceStart = mix( lineDistanceEnd, lineDistanceStart, alpha );

					#endif

				}

			}

			#ifdef USE_DASH

				vLineDistance = ( position.y < 0.5 ) ? lineDistanceStart : lineDistanceEnd;
				vUv = uv;

			#endif

			// clip space
			vec4 clipStart = projectionMatrix * start;
			vec4 clipEnd = projectionMatrix * end;

			// ndc space
			vec3 ndcStart = clipStart.xyz / clipStart.w;
			vec3 ndcEnd = clipEnd.xyz / clipEnd.w;

			// direction
			vec2 dir = ndcEnd.xy - ndcStart.xy;

			// account for clip-space aspect ratio
			dir.x *= aspect;
			dir = normalize( dir );

			#ifdef WORLD_UNITS

				vec3 worldDir = normalize( end.xyz - start.xyz );
				vec3 tmpFwd = perspective ? normalize( mix( start.xyz, end.xyz, 0.5 ) ) : vec3( 0.0, 0.0, - 1.0 );
				vec3 worldUp = normalize( cross( worldDir, tmpFwd ) );
				vec3 worldFwd = cross( worldDir, worldUp );
				worldPos = position.y < 0.5 ? start: end;

				// height offset
				float hw = linewidth * 0.5;
				worldPos.xyz += position.x < 0.0 ? hw * worldUp : - hw * worldUp;

				// don't extend the line if we're rendering dashes because we
				// won't be rendering the endcaps
				#ifndef USE_DASH

					// cap extension
					worldPos.xyz += position.y < 0.5 ? - hw * worldDir : hw * worldDir;

					// add width to the box
					worldPos.xyz += worldFwd * hw;

					// endcaps
					if ( position.y > 1.0 || position.y < 0.0 ) {

						worldPos.xyz -= worldFwd * 2.0 * hw;

					}

				#endif

				// project the worldpos
				vec4 clip = projectionMatrix * worldPos;

				// shift the depth of the projected points so the line
				// segments overlap neatly
				vec3 clipPose = ( position.y < 0.5 ) ? ndcStart : ndcEnd;

				// only shift the depth of vertices in front of the camera (#35137)
				if ( clip.w > 0.0 ) clip.z = clipPose.z * clip.w;

			#else

				vec2 offset = vec2( dir.y, - dir.x );
				// undo aspect ratio adjustment
				dir.x /= aspect;
				offset.x /= aspect;

				// sign flip
				if ( position.x < 0.0 ) offset *= - 1.0;

				// endcaps
				if ( position.y < 0.0 ) {

					offset += - dir;

				} else if ( position.y > 1.0 ) {

					offset += dir;

				}

				// adjust for linewidth
				offset *= linewidth;

				// adjust for clip-space to screen-space conversion // maybe resolution should be based on viewport ...
				offset /= resolution.y;

				// select end
				vec4 clip = ( position.y < 0.5 ) ? clipStart : clipEnd;

				// back to clip space
				offset *= clip.w;

				clip.xy += offset;

			#endif

			gl_Position = clip;

			vec4 mvPosition = ( position.y < 0.5 ) ? start : end; // this is an approximation

			#include <logdepthbuf_vertex>
			#include <clipping_planes_vertex>
			#include <fog_vertex>

		}
		`,fragmentShader:`
		uniform vec3 diffuse;
		uniform float opacity;
		uniform float linewidth;

		#ifdef USE_DASH

			uniform float dashOffset;
			uniform float dashSize;
			uniform float gapSize;

		#endif

		varying float vLineDistance;

		#ifdef WORLD_UNITS

			varying vec4 worldPos;
			varying vec3 worldStart;
			varying vec3 worldEnd;

			#ifdef USE_DASH

				varying vec2 vUv;

			#endif

		#else

			varying vec2 vUv;

		#endif

		#include <common>
		#include <color_pars_fragment>
		#include <fog_pars_fragment>
		#include <logdepthbuf_pars_fragment>
		#include <clipping_planes_pars_fragment>

		vec2 closestLineToLine(vec3 p1, vec3 p2, vec3 p3, vec3 p4) {

			float mua;
			float mub;

			vec3 p13 = p1 - p3;
			vec3 p43 = p4 - p3;

			vec3 p21 = p2 - p1;

			float d1343 = dot( p13, p43 );
			float d4321 = dot( p43, p21 );
			float d1321 = dot( p13, p21 );
			float d4343 = dot( p43, p43 );
			float d2121 = dot( p21, p21 );

			float denom = d2121 * d4343 - d4321 * d4321;

			float numer = d1343 * d4321 - d1321 * d4343;

			mua = numer / denom;
			mua = clamp( mua, 0.0, 1.0 );
			mub = ( d1343 + d4321 * ( mua ) ) / d4343;
			mub = clamp( mub, 0.0, 1.0 );

			return vec2( mua, mub );

		}

		void main() {

			float alpha = opacity;
			vec4 diffuseColor = vec4( diffuse, alpha );

			#include <clipping_planes_fragment>

			#ifdef USE_DASH

				if ( vUv.y < - 1.0 || vUv.y > 1.0 ) discard; // discard endcaps

				if ( mod( vLineDistance + dashOffset, dashSize + gapSize ) > dashSize ) discard; // todo - FIX

			#endif

			#ifdef WORLD_UNITS

				float len;

				if ( isOrthographic ) {

					// View rays are parallel to the z axis so the distance reduces to camera-space XY
					vec2 lineDir = worldEnd.xy - worldStart.xy;
					float t = clamp( dot( worldPos.xy - worldStart.xy, lineDir ) / dot( lineDir, lineDir ), 0.0, 1.0 );
					len = length( worldStart.xy + lineDir * t - worldPos.xy );

				} else {

					// Find the closest points on the view ray and the line segment
					vec3 rayEnd = normalize( worldPos.xyz ) * 1e5;
					vec3 lineDir = worldEnd - worldStart;
					vec2 params = closestLineToLine( worldStart, worldEnd, vec3( 0.0, 0.0, 0.0 ), rayEnd );

					vec3 p1 = worldStart + lineDir * params.x;
					vec3 p2 = rayEnd * params.y;
					vec3 delta = p1 - p2;
					len = length( delta );

				}

				float norm = len / linewidth;

				#ifndef USE_DASH

					#ifdef USE_ALPHA_TO_COVERAGE

						float dnorm = fwidth( norm );
						alpha = 1.0 - smoothstep( 0.5 - dnorm, 0.5 + dnorm, norm );

					#else

						if ( norm > 0.5 ) {

							discard;

						}

					#endif

				#endif

			#else

				#ifdef USE_ALPHA_TO_COVERAGE

					// artifacts appear on some hardware if a derivative is taken within a conditional
					float a = vUv.x;
					float b = ( vUv.y > 0.0 ) ? vUv.y - 1.0 : vUv.y + 1.0;
					float len2 = a * a + b * b;
					float dlen = fwidth( len2 );

					if ( abs( vUv.y ) > 1.0 ) {

						alpha = 1.0 - smoothstep( 1.0 - dlen, 1.0 + dlen, len2 );

					}

				#else

					if ( abs( vUv.y ) > 1.0 ) {

						float a = vUv.x;
						float b = ( vUv.y > 0.0 ) ? vUv.y - 1.0 : vUv.y + 1.0;
						float len2 = a * a + b * b;

						if ( len2 > 1.0 ) discard;

					}

				#endif

			#endif

			#include <logdepthbuf_fragment>
			#include <color_fragment>

			gl_FragColor = vec4( diffuseColor.rgb, alpha );

			#include <tonemapping_fragment>
			#include <colorspace_fragment>
			#include <fog_fragment>
			#include <premultiplied_alpha_fragment>

		}
		`};var T=class extends c{constructor(e){super({type:`LineMaterial`,uniforms:i.clone(u.line.uniforms),vertexShader:u.line.vertexShader,fragmentShader:u.line.fragmentShader,clipping:!0}),this.isLineMaterial=!0,this.setValues(e)}get color(){return this.uniforms.diffuse.value}set color(e){this.uniforms.diffuse.value=e}get worldUnits(){return`WORLD_UNITS`in this.defines}set worldUnits(e){e===!0!==this.worldUnits&&(this.needsUpdate=!0),e===!0?this.defines.WORLD_UNITS=``:delete this.defines.WORLD_UNITS}get linewidth(){return this.uniforms.linewidth.value}set linewidth(e){this.uniforms.linewidth&&(this.uniforms.linewidth.value=e)}get dashed(){return`USE_DASH`in this.defines}set dashed(e){e===!0!==this.dashed&&(this.needsUpdate=!0),e===!0?this.defines.USE_DASH=``:delete this.defines.USE_DASH}get dashScale(){return this.uniforms.dashScale.value}set dashScale(e){this.uniforms.dashScale.value=e}get dashSize(){return this.uniforms.dashSize.value}set dashSize(e){this.uniforms.dashSize.value=e}get dashOffset(){return this.uniforms.dashOffset.value}set dashOffset(e){this.uniforms.dashOffset.value=e}get gapSize(){return this.uniforms.gapSize.value}set gapSize(e){this.uniforms.gapSize.value=e}get opacity(){return this.uniforms.opacity.value}set opacity(e){this.uniforms&&(this.uniforms.opacity.value=e)}get resolution(){return this.uniforms.resolution.value}set resolution(e){this.uniforms.resolution.value.copy(e)}get alphaToCoverage(){return`USE_ALPHA_TO_COVERAGE`in this.defines}set alphaToCoverage(e){this.defines&&(e===!0!==this.alphaToCoverage&&(this.needsUpdate=!0),e===!0?this.defines.USE_ALPHA_TO_COVERAGE=``:delete this.defines.USE_ALPHA_TO_COVERAGE)}},E=new m,D=new t,O=class extends d{constructor(){super(),this.isLineSegmentsGeometry=!0,this.type=`LineSegmentsGeometry`,this.setIndex([0,2,1,2,3,1,2,4,3,4,5,3,4,6,5,6,7,5]),this.setAttribute(`position`,new a([-1,2,0,1,2,0,-1,1,0,1,1,0,-1,0,0,1,0,0,-1,-1,0,1,-1,0],3)),this.setAttribute(`uv`,new a([-1,2,1,2,-1,1,1,1,-1,-1,1,-1,-1,-2,1,-2],2))}applyMatrix4(e){let t=this.attributes.instanceStart,n=this.attributes.instanceEnd;return t!==void 0&&(t.applyMatrix4(e),n.applyMatrix4(e),t.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this}setPositions(e){let t;e instanceof Float32Array?t=e:Array.isArray(e)&&(t=new Float32Array(e));let n=this.attributes.instanceStart;if(n!==void 0&&n.count===t.length/6)n.data.array=t,n.data.needsUpdate=!0;else{let e=new y(t,6,1);this.setAttribute(`instanceStart`,new o(e,3,0)),this.setAttribute(`instanceEnd`,new o(e,3,3))}return this.instanceCount=this.attributes.instanceStart.count,this.computeBoundingBox(),this.computeBoundingSphere(),this}setColors(e){let t;e instanceof Float32Array?t=e:Array.isArray(e)&&(t=new Float32Array(e));let n=this.attributes.instanceColorStart;if(n!==void 0&&n.count===t.length/6)n.data.array=t,n.data.needsUpdate=!0;else{let e=new y(t,6,1);this.setAttribute(`instanceColorStart`,new o(e,3,0)),this.setAttribute(`instanceColorEnd`,new o(e,3,3))}return this}fromWireframeGeometry(e){return this.setPositions(e.attributes.position.array),this}fromEdgesGeometry(e){return this.setPositions(e.attributes.position.array),this}fromMesh(e){return this.fromWireframeGeometry(new x(e.geometry)),this}fromLineSegments(e){let t=e.geometry;return this.setPositions(t.attributes.position.array),this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new m);let e=this.attributes.instanceStart,t=this.attributes.instanceEnd;e!==void 0&&t!==void 0&&(this.boundingBox.setFromBufferAttribute(e),E.setFromBufferAttribute(t),this.boundingBox.union(E))}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new C),this.boundingBox===null&&this.computeBoundingBox();let e=this.attributes.instanceStart,t=this.attributes.instanceEnd;if(e!==void 0&&t!==void 0){let n=this.boundingSphere.center;this.boundingBox.getCenter(n);let r=0;for(let i=0,a=e.count;i<a;i++)D.fromBufferAttribute(e,i),r=Math.max(r,n.distanceToSquared(D)),D.fromBufferAttribute(t,i),r=Math.max(r,n.distanceToSquared(D));this.boundingSphere.radius=Math.sqrt(r),isNaN(this.boundingSphere.radius)&&console.error(`THREE.LineSegmentsGeometry.computeBoundingSphere(): Computed radius is NaN. The instanced position data is likely to have NaN values.`,this)}}toJSON(){}},k=new e,A=new t,j=new t,M=new e,N=new e,P=new e,F=new t,I=new f,L=new s,R=new t,z=new m,B=new C,V=new e,H,U;function W(e,t,n){return V.set(0,0,-t,1).applyMatrix4(e.projectionMatrix),V.multiplyScalar(1/V.w),V.x=U/n.width,V.y=U/n.height,V.applyMatrix4(e.projectionMatrixInverse),V.multiplyScalar(1/V.w),Math.abs(Math.max(V.x,V.y))}function ce(e,n){let r=e.matrixWorld,i=e.geometry,a=i.attributes.instanceStart,o=i.attributes.instanceEnd,s=Math.min(i.instanceCount,a.count);for(let i=0,c=s;i<c;i++){L.start.fromBufferAttribute(a,i),L.end.fromBufferAttribute(o,i),L.applyMatrix4(r);let s=new t,c=new t;H.distanceSqToSegment(L.start,L.end,c,s),c.distanceTo(s)<U*.5&&n.push({point:c,pointOnLine:s,distance:H.origin.distanceTo(c),object:e,face:null,faceIndex:i,uv:null,uv1:null})}}function le(e,n,r){let i=n.projectionMatrix,a=e.material.resolution,o=e.matrixWorld,s=e.geometry,c=s.attributes.instanceStart,l=s.attributes.instanceEnd,u=Math.min(s.instanceCount,c.count),d=-n.near;H.at(1,P),P.w=1,P.applyMatrix4(n.matrixWorldInverse),P.applyMatrix4(i),P.multiplyScalar(1/P.w),P.x*=a.x/2,P.y*=a.y/2,P.z=0,F.copy(P),I.multiplyMatrices(n.matrixWorldInverse,o);for(let n=0,s=u;n<s;n++){if(M.fromBufferAttribute(c,n),N.fromBufferAttribute(l,n),M.w=1,N.w=1,M.applyMatrix4(I),N.applyMatrix4(I),M.z>d&&N.z>d)continue;if(M.z>d){let e=M.z-N.z,t=(M.z-d)/e;M.lerp(N,t)}else if(N.z>d){let e=N.z-M.z,t=(N.z-d)/e;N.lerp(M,t)}M.applyMatrix4(i),N.applyMatrix4(i),M.multiplyScalar(1/M.w),N.multiplyScalar(1/N.w),M.x*=a.x/2,M.y*=a.y/2,N.x*=a.x/2,N.y*=a.y/2,L.start.copy(M),L.start.z=0,L.end.copy(N),L.end.z=0;let s=L.closestPointToPointParameter(F,!0);L.at(s,R);let u=h.lerp(M.z,N.z,s),f=u>=-1&&u<=1,p=F.distanceTo(R)<U*.5;if(f&&p){L.start.fromBufferAttribute(c,n),L.end.fromBufferAttribute(l,n),L.start.applyMatrix4(o),L.end.applyMatrix4(o);let i=new t,a=new t;H.distanceSqToSegment(L.start,L.end,a,i),r.push({point:a,pointOnLine:i,distance:H.origin.distanceTo(a),object:e,face:null,faceIndex:n,uv:null,uv1:null})}}}var ue=class extends l{constructor(e=new O,t=new T({color:Math.random()*0xffffff})){super(e,t),this.isLineSegments2=!0,this.type=`LineSegments2`}computeLineDistances(){let e=this.geometry,t=e.attributes.instanceStart,n=e.attributes.instanceEnd,r=new Float32Array(2*t.count);for(let e=0,i=0,a=t.count;e<a;e++,i+=2)A.fromBufferAttribute(t,e),j.fromBufferAttribute(n,e),r[i]=i===0?0:r[i-1],r[i+1]=r[i]+A.distanceTo(j);let i=e.attributes.instanceDistanceStart;if(i!==void 0&&i.count===t.count)i.data.array=r,i.data.needsUpdate=!0;else{let t=new y(r,2,1);e.setAttribute(`instanceDistanceStart`,new o(t,1,0)),e.setAttribute(`instanceDistanceEnd`,new o(t,1,1))}return this}raycast(e,t){let n=this.material.worldUnits,r=e.camera;if(r===null&&!n&&console.error(`LineSegments2: "Raycaster.camera" needs to be set in order to raycast against LineSegments2 while worldUnits is set to false.`),n===!1&&(this.material.resolution.x===0||this.material.resolution.y===0))return;let i=e.params.Line2===void 0?0:e.params.Line2.threshold||0;H=e.ray;let a=this.matrixWorld,o=this.geometry,s=this.material,c,l;U=s.linewidth+i,o.boundingSphere===null&&o.computeBoundingSphere(),B.copy(o.boundingSphere).applyMatrix4(a),c=n?U*.5:W(r,Math.max(r.near,B.distanceToPoint(H.origin)),s.resolution),B.radius+=c,H.intersectsSphere(B)!==!1&&(o.boundingBox===null&&o.computeBoundingBox(),z.copy(o.boundingBox).applyMatrix4(a),l=n?U*.5:W(r,Math.max(r.near,z.distanceToPoint(H.origin)),s.resolution),z.expandByScalar(l),H.intersectsBox(z)!==!1&&(n?ce(this,t):le(this,r,t)))}onBeforeRender(e){let t=this.material.uniforms;t&&t.resolution&&(e.getViewport(k),this.material.uniforms.resolution.value.set(k.z,k.w))}},G=ie(),K=26,de=Math.tan(K*Math.PI/360),et={jasny:{kafelek:`#ffffff`,wygaszony:`#d3d8dd`,wybrany:`#ffedae`,bok:`#bcc5ce`,krawedz:`#d5dbe0`,glowne:`#c3cad1`,male:`#dde2e6`,woda:`#dbe8f2`,dzielnica:`#8f99a3`,cien:.16},ciemny:{kafelek:`#3a4249`,wygaszony:`#22272c`,wybrany:`#75601d`,bok:`#20262b`,krawedz:`#171b1f`,glowne:`#5b6670`,male:`#485159`,woda:`#2a3a47`,dzielnica:`#8a95a0`,cien:.5}},tt=()=>matchMedia(`(prefers-reduced-motion: reduce)`).matches,q=(e,t,n,r)=>tt()?t:t+(e-t)*Math.exp(-n*r);function J({punkty:e,kolor:t,grubosc:n}){let r=w.useMemo(()=>function(e,t,n){let r=new ue(new O().setPositions(e),new T({color:t,linewidth:n}));return r.raycast=()=>{},r.frustumCulled=!1,r}(e,t,n),[e,t,n]);return w.useEffect(()=>()=>{r.geometry.dispose(),r.material.dispose()},[r]),G.jsx(`primitive`,{object:r})}var Y=w.memo(function({kafelek:e,wysokosc:t,uniesiona:r,kolor:i,paleta:a,obrys:o,most:s,najedz:c,kliknij:l,children:u}){let d=w.useRef(null),f=g(e=>e.invalidate),m=r?t*1.75:t,{bryla:h,krawedz:v}=w.useMemo(()=>{let t=e.wielokaty.map(([e,...t])=>{let r=e=>e.map(([e,t])=>new S(e,-t)),i=new n(r(e));return i.holes.push(...t.map(e=>new n(r(e)))),i});return{bryla:new _(t,{depth:1,bevelEnabled:!1}).rotateX(-Math.PI/2),krawedz:e.wielokaty.flat().flatMap(e=>e.slice(1).flatMap(([t,n],r)=>[e[r][0],1,e[r][1],t,1,n]))}},[e]);return w.useEffect(()=>()=>h.dispose(),[h]),w.useEffect(()=>f(),[m,f]),w.useEffect(()=>{let{wysokosci:t}=s.current;return()=>{t.delete(e.id)}},[e.id,s]),p((t,n)=>{let r=d.current,i=q(r.scale.y,m,11,Math.min(n,.05)),a=Math.abs(i-m)<m*.004;r.scale.y=a?m:i,s.current.wysokosci.set(e.id,r.scale.y),a||f()},-2),G.jsxs(`group`,{ref:d,scale:[1,.3,1],children:[G.jsxs(`mesh`,{geometry:h,castShadow:!0,receiveShadow:!0,onPointerMove:t=>{t.stopPropagation(),c(e,t.nativeEvent)},onPointerOut:()=>c(null),onClick:t=>{t.stopPropagation(),t.delta<7&&l(e,t.point.x,t.point.z)},children:[G.jsx(`meshLambertMaterial`,{attach:`material-0`,color:i,polygonOffset:!0,polygonOffsetFactor:1,polygonOffsetUnits:2}),G.jsx(`meshLambertMaterial`,{attach:`material-1`,color:a.bok})]}),G.jsx(J,{punkty:v,kolor:a.krawedz,grubosc:o}),u]})});function X({odcinki:e,kolor:t,grubosc:n}){let r=w.useMemo(()=>e.flatMap(e=>{let t=[];for(let n=0;n<e.length;n+=2)t.push(re(e[n],e[n+1]));return t.slice(1).flatMap(([e,n],r)=>[t[r][0],1,t[r][1],e,1,n])}),[e]);return r.length?G.jsx(J,{punkty:r,kolor:t,grubosc:n}):null}function Z({wielokaty:e,kolor:t,y:r,krycie:i=1}){let a=w.useMemo(()=>{let t=e=>new n(e.map(([e,t])=>new S(e,-t)));return new b(e.filter(e=>(e[0]?.length??0)>3).map(([e,...n])=>{let r=t(e);return r.holes.push(...n.map(t)),r})).rotateX(-Math.PI/2)},[e]);return w.useEffect(()=>()=>a.dispose(),[a]),G.jsx(`mesh`,{geometry:a,"position-y":r,raycast:()=>{},children:G.jsx(`meshBasicMaterial`,{color:t,transparent:i<1,opacity:i,polygonOffset:!0,polygonOffsetFactor:0,polygonOffsetUnits:0})})}var Q=(e,t)=>{let n=[];for(let r=2;r<e.length;r+=2)n.push(e[r-2],t,e[r-1],e[r],t,e[r+1]);return n},$=1.6;function nt({tlo:e,paleta:t,widok:n}){let r=w.useMemo(()=>e.glowne.flatMap(e=>Q(e,1.604)),[e]),i=w.useMemo(()=>e.male.flatMap(e=>Q(e,1.603)),[e]),a=n<2.2;return G.jsxs(G.Fragment,{children:[e.woda.length>0&&G.jsx(Z,{wielokaty:e.woda,kolor:t.woda,y:1.601}),i.length>0&&n<14&&G.jsx(J,{punkty:i,kolor:t.male,grubosc:a?5:n<5?3:1.5}),r.length>0&&G.jsx(J,{punkty:r,kolor:t.glowne,grubosc:a?8:n<5?5:n<14?3:1.5})]})}function rt({dzielnice:e,wybrana:t,paleta:n,akcent:r}){let i=w.useMemo(()=>e.flatMap(e=>e.obwody.flatMap(e=>Q(e.flat(),1.606))),[e]),a=w.useMemo(()=>t?.obwody.flatMap(e=>Q(e.flat(),1.608))??[],[t]),o=w.useMemo(()=>t?.obwody.map(e=>[e])??[],[t]);return G.jsxs(G.Fragment,{children:[t&&G.jsx(Z,{wielokaty:o,kolor:r,y:1.602,krycie:.12}),i.length>0&&G.jsx(J,{punkty:i,kolor:n.dzielnica,grubosc:1.25}),a.length>0&&G.jsx(J,{punkty:a,kolor:r,grubosc:3})]})}function it({most:e,plytka:n,poZmianie:r}){let{camera:i,size:a,invalidate:o}=g(),s=w.useRef({x:0,z:0,widok:0}),c=w.useMemo(()=>new t,[]);return w.useEffect(()=>{let t=e.current;t.odswiez=o,t.rzutuj=()=>{for(let{el:e,x:n,z:r,plytka:o}of t.znaczniki.values()){c.set(n,t.wysokosci.get(o)??t.wysokosci.get(o.slice(0,2))??0,r).project(i);let s=(c.x+1)/2*a.width,l=(1-c.y)/2*a.height;e.style.transform=`translate(${s.toFixed(1)}px, ${l.toFixed(1)}px)`,e.style.visibility=Math.abs(c.x)>1.1||Math.abs(c.y)>1.15?`hidden`:`visible`}},s.current={x:0,z:0,widok:0},o()},[i,a,o,e,c]),p((t,c)=>{let l=e.current,u=Math.min(c,.05),{teraz:d,cel:f}=l,p=Math.exp(q(Math.log(d.widok),Math.log(f.widok),6,u)),m=d.widok-f.widok,h=Math.min(q(1,0,7,u),m>f.widok*.01?(p-f.widok)/m:1),g=f.x+(d.x-f.x)*h,_=f.z+(d.z-f.z)*h,v=Math.abs(p/f.widok-1)<.002&&Math.hypot(g-f.x,_-f.z)<f.widok*5e-4;l.teraz=v?{...f}:{x:g,z:_,widok:p};let y=n?l.wysokosci.get(n)??0:0,b=l.teraz.widok/2/de,x=i;x.position.set(l.teraz.x,y+b*ae,l.teraz.z+b*Math.sin(oe)),x.lookAt(l.teraz.x,y,l.teraz.z),x.near=b*.1,x.far=b*6,x.updateProjectionMatrix(),x.updateMatrixWorld(),l.rzutuj();let S=s.current,C=Math.hypot(l.teraz.x-S.x,l.teraz.z-S.z);(Math.abs(l.teraz.widok/S.widok-1)>.05||C>l.teraz.widok*.12||v&&(S.widok!==l.teraz.widok||C>0))&&(s.current=l.teraz,r(l.teraz,a.height)),v||o()},-1),null}function at({most:e,ciemny:t,aktywne:n,gmina:r,gminy:i,ulice:a,tlo:o,dzielnice:s,dzielnica:c,widok:l,najechany:u,wybrane:d,najedz:f,kliknij:p,poZmianie:m}){let h=et[t?`ciemny`:`jasny`],g=l<9,_=o!==null&&o.glowne.length+o.male.length>0,y={most:e,paleta:h,najedz:f,kliknij:p},b=(e,t)=>d(e)?h.wybrany:t?h.wygaszony:h.kafelek;return G.jsxs(v,{flat:!0,shadows:`percentage`,frameloop:`demand`,dpr:[1,2],camera:{fov:K,position:[0,1500,1e3]},"aria-hidden":`true`,children:[G.jsx(`ambientLight`,{intensity:2.35}),G.jsx(`directionalLight`,{position:[-400,900,350],intensity:.92,castShadow:!0,"shadow-mapSize":[2048,2048],"shadow-camera-left":-620,"shadow-camera-right":620,"shadow-camera-top":620,"shadow-camera-bottom":-620,"shadow-camera-near":200,"shadow-camera-far":2e3,"shadow-normalBias":1}),G.jsxs(`mesh`,{"rotation-x":-Math.PI/2,receiveShadow:!0,raycast:()=>{},children:[G.jsx(`planeGeometry`,{args:[3e3,3e3]}),G.jsx(`shadowMaterial`,{transparent:!0,opacity:h.cien})]}),ne.filter(e=>!(i&&e.id===n)).map(e=>G.jsx(Y,{...y,kafelek:e,wysokosc:r?.4:n?2:30,uniesiona:u===e.id,kolor:b(e.id,n!==null&&n!==e.id),obrys:n?2:3},e.id)),i?.map(e=>G.jsx(Y,{...y,kafelek:e,wysokosc:r===e.id?$:r?1.58:6,uniesiona:u===e.id&&!r,kolor:b(e.id,r!==null&&r!==e.id),obrys:se(e.id).length?2:1.25,children:r===e.id&&a&&!_&&G.jsxs(G.Fragment,{children:[g&&G.jsx(X,{odcinki:a.male,kolor:h.male,grubosc:3}),G.jsx(X,{odcinki:a.glowne,kolor:h.glowne,grubosc:g?5:1.5})]})},e.id)),r&&_&&G.jsx(nt,{tlo:o,paleta:h,widok:l}),r&&s.length>0&&G.jsx(rt,{dzielnice:s,wybrana:c,paleta:h,akcent:`#f5b800`}),G.jsx(it,{most:e,plytka:r??null,poZmianie:m})]})}export{at as default};