import{C as e,S as t,_ as n,a as r,b as i,c as a,d as o,f as s,g as c,h as l,i as u,l as d,m as f,n as p,o as m,p as h,r as g,s as _,t as v,u as y,v as b,w as x,x as S,y as C}from"./react-three-fiber.esm-C4MTl6AP.js";import{_ as w,f as ee,g as te,i as ne,m as re,p as ie,w as ae,x as oe,y as se}from"./index-w3o2ROzU.js";var T=ae(oe(),1);r.line={worldUnits:{value:1},linewidth:{value:1},resolution:{value:new S},dashOffset:{value:0},dashScale:{value:1},dashSize:{value:1},gapSize:{value:1}},u.line={uniforms:i.merge([r.common,r.fog,r.line]),vertexShader:`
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
		`};var E=class extends c{constructor(e){super({type:`LineMaterial`,uniforms:i.clone(u.line.uniforms),vertexShader:u.line.vertexShader,fragmentShader:u.line.fragmentShader,clipping:!0}),this.isLineMaterial=!0,this.setValues(e)}get color(){return this.uniforms.diffuse.value}set color(e){this.uniforms.diffuse.value=e}get worldUnits(){return`WORLD_UNITS`in this.defines}set worldUnits(e){e===!0!==this.worldUnits&&(this.needsUpdate=!0),e===!0?this.defines.WORLD_UNITS=``:delete this.defines.WORLD_UNITS}get linewidth(){return this.uniforms.linewidth.value}set linewidth(e){this.uniforms.linewidth&&(this.uniforms.linewidth.value=e)}get dashed(){return`USE_DASH`in this.defines}set dashed(e){e===!0!==this.dashed&&(this.needsUpdate=!0),e===!0?this.defines.USE_DASH=``:delete this.defines.USE_DASH}get dashScale(){return this.uniforms.dashScale.value}set dashScale(e){this.uniforms.dashScale.value=e}get dashSize(){return this.uniforms.dashSize.value}set dashSize(e){this.uniforms.dashSize.value=e}get dashOffset(){return this.uniforms.dashOffset.value}set dashOffset(e){this.uniforms.dashOffset.value=e}get gapSize(){return this.uniforms.gapSize.value}set gapSize(e){this.uniforms.gapSize.value=e}get opacity(){return this.uniforms.opacity.value}set opacity(e){this.uniforms&&(this.uniforms.opacity.value=e)}get resolution(){return this.uniforms.resolution.value}set resolution(e){this.uniforms.resolution.value.copy(e)}get alphaToCoverage(){return`USE_ALPHA_TO_COVERAGE`in this.defines}set alphaToCoverage(e){this.defines&&(e===!0!==this.alphaToCoverage&&(this.needsUpdate=!0),e===!0?this.defines.USE_ALPHA_TO_COVERAGE=``:delete this.defines.USE_ALPHA_TO_COVERAGE)}},D=new m,O=new t,k=class extends d{constructor(){super(),this.isLineSegmentsGeometry=!0,this.type=`LineSegmentsGeometry`,this.setIndex([0,2,1,2,3,1,2,4,3,4,5,3,4,6,5,6,7,5]),this.setAttribute(`position`,new a([-1,2,0,1,2,0,-1,1,0,1,1,0,-1,0,0,1,0,0,-1,-1,0,1,-1,0],3)),this.setAttribute(`uv`,new a([-1,2,1,2,-1,1,1,1,-1,-1,1,-1,-1,-2,1,-2],2))}applyMatrix4(e){let t=this.attributes.instanceStart,n=this.attributes.instanceEnd;return t!==void 0&&(t.applyMatrix4(e),n.applyMatrix4(e),t.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this}setPositions(e){let t;e instanceof Float32Array?t=e:Array.isArray(e)&&(t=new Float32Array(e));let n=this.attributes.instanceStart;if(n!==void 0&&n.count===t.length/6)n.data.array=t,n.data.needsUpdate=!0;else{let e=new y(t,6,1);this.setAttribute(`instanceStart`,new o(e,3,0)),this.setAttribute(`instanceEnd`,new o(e,3,3))}return this.instanceCount=this.attributes.instanceStart.count,this.computeBoundingBox(),this.computeBoundingSphere(),this}setColors(e){let t;e instanceof Float32Array?t=e:Array.isArray(e)&&(t=new Float32Array(e));let n=this.attributes.instanceColorStart;if(n!==void 0&&n.count===t.length/6)n.data.array=t,n.data.needsUpdate=!0;else{let e=new y(t,6,1);this.setAttribute(`instanceColorStart`,new o(e,3,0)),this.setAttribute(`instanceColorEnd`,new o(e,3,3))}return this}fromWireframeGeometry(e){return this.setPositions(e.attributes.position.array),this}fromEdgesGeometry(e){return this.setPositions(e.attributes.position.array),this}fromMesh(e){return this.fromWireframeGeometry(new x(e.geometry)),this}fromLineSegments(e){let t=e.geometry;return this.setPositions(t.attributes.position.array),this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new m);let e=this.attributes.instanceStart,t=this.attributes.instanceEnd;e!==void 0&&t!==void 0&&(this.boundingBox.setFromBufferAttribute(e),D.setFromBufferAttribute(t),this.boundingBox.union(D))}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new C),this.boundingBox===null&&this.computeBoundingBox();let e=this.attributes.instanceStart,t=this.attributes.instanceEnd;if(e!==void 0&&t!==void 0){let n=this.boundingSphere.center;this.boundingBox.getCenter(n);let r=0;for(let i=0,a=e.count;i<a;i++)O.fromBufferAttribute(e,i),r=Math.max(r,n.distanceToSquared(O)),O.fromBufferAttribute(t,i),r=Math.max(r,n.distanceToSquared(O));this.boundingSphere.radius=Math.sqrt(r),isNaN(this.boundingSphere.radius)&&console.error(`THREE.LineSegmentsGeometry.computeBoundingSphere(): Computed radius is NaN. The instanced position data is likely to have NaN values.`,this)}}toJSON(){}},A=new e,j=new t,M=new t,N=new e,P=new e,F=new e,I=new t,L=new f,R=new s,z=new t,B=new m,V=new C,H=new e,U,W;function G(e,t,n){return H.set(0,0,-t,1).applyMatrix4(e.projectionMatrix),H.multiplyScalar(1/H.w),H.x=W/n.width,H.y=W/n.height,H.applyMatrix4(e.projectionMatrixInverse),H.multiplyScalar(1/H.w),Math.abs(Math.max(H.x,H.y))}function ce(e,n){let r=e.matrixWorld,i=e.geometry,a=i.attributes.instanceStart,o=i.attributes.instanceEnd,s=Math.min(i.instanceCount,a.count);for(let i=0,c=s;i<c;i++){R.start.fromBufferAttribute(a,i),R.end.fromBufferAttribute(o,i),R.applyMatrix4(r);let s=new t,c=new t;U.distanceSqToSegment(R.start,R.end,c,s),c.distanceTo(s)<W*.5&&n.push({point:c,pointOnLine:s,distance:U.origin.distanceTo(c),object:e,face:null,faceIndex:i,uv:null,uv1:null})}}function le(e,n,r){let i=n.projectionMatrix,a=e.material.resolution,o=e.matrixWorld,s=e.geometry,c=s.attributes.instanceStart,l=s.attributes.instanceEnd,u=Math.min(s.instanceCount,c.count),d=-n.near;U.at(1,F),F.w=1,F.applyMatrix4(n.matrixWorldInverse),F.applyMatrix4(i),F.multiplyScalar(1/F.w),F.x*=a.x/2,F.y*=a.y/2,F.z=0,I.copy(F),L.multiplyMatrices(n.matrixWorldInverse,o);for(let n=0,s=u;n<s;n++){if(N.fromBufferAttribute(c,n),P.fromBufferAttribute(l,n),N.w=1,P.w=1,N.applyMatrix4(L),P.applyMatrix4(L),N.z>d&&P.z>d)continue;if(N.z>d){let e=N.z-P.z,t=(N.z-d)/e;N.lerp(P,t)}else if(P.z>d){let e=P.z-N.z,t=(P.z-d)/e;P.lerp(N,t)}N.applyMatrix4(i),P.applyMatrix4(i),N.multiplyScalar(1/N.w),P.multiplyScalar(1/P.w),N.x*=a.x/2,N.y*=a.y/2,P.x*=a.x/2,P.y*=a.y/2,R.start.copy(N),R.start.z=0,R.end.copy(P),R.end.z=0;let s=R.closestPointToPointParameter(I,!0);R.at(s,z);let u=h.lerp(N.z,P.z,s),f=u>=-1&&u<=1,p=I.distanceTo(z)<W*.5;if(f&&p){R.start.fromBufferAttribute(c,n),R.end.fromBufferAttribute(l,n),R.start.applyMatrix4(o),R.end.applyMatrix4(o);let i=new t,a=new t;U.distanceSqToSegment(R.start,R.end,a,i),r.push({point:a,pointOnLine:i,distance:U.origin.distanceTo(a),object:e,face:null,faceIndex:n,uv:null,uv1:null})}}}var ue=class extends l{constructor(e=new k,t=new E({color:Math.random()*0xffffff})){super(e,t),this.isLineSegments2=!0,this.type=`LineSegments2`}computeLineDistances(){let e=this.geometry,t=e.attributes.instanceStart,n=e.attributes.instanceEnd,r=new Float32Array(2*t.count);for(let e=0,i=0,a=t.count;e<a;e++,i+=2)j.fromBufferAttribute(t,e),M.fromBufferAttribute(n,e),r[i]=i===0?0:r[i-1],r[i+1]=r[i]+j.distanceTo(M);let i=e.attributes.instanceDistanceStart;if(i!==void 0&&i.count===t.count)i.data.array=r,i.data.needsUpdate=!0;else{let t=new y(r,2,1);e.setAttribute(`instanceDistanceStart`,new o(t,1,0)),e.setAttribute(`instanceDistanceEnd`,new o(t,1,1))}return this}raycast(e,t){let n=this.material.worldUnits,r=e.camera;if(r===null&&!n&&console.error(`LineSegments2: "Raycaster.camera" needs to be set in order to raycast against LineSegments2 while worldUnits is set to false.`),n===!1&&(this.material.resolution.x===0||this.material.resolution.y===0))return;let i=e.params.Line2===void 0?0:e.params.Line2.threshold||0;U=e.ray;let a=this.matrixWorld,o=this.geometry,s=this.material,c,l;W=s.linewidth+i,o.boundingSphere===null&&o.computeBoundingSphere(),V.copy(o.boundingSphere).applyMatrix4(a),c=n?W*.5:G(r,Math.max(r.near,V.distanceToPoint(U.origin)),s.resolution),V.radius+=c,U.intersectsSphere(V)!==!1&&(o.boundingBox===null&&o.computeBoundingBox(),B.copy(o.boundingBox).applyMatrix4(a),l=n?W*.5:G(r,Math.max(r.near,B.distanceToPoint(U.origin)),s.resolution),B.expandByScalar(l),U.intersectsBox(B)!==!1&&(n?ce(this,t):le(this,r,t)))}onBeforeRender(e){let t=this.material.uniforms;t&&t.resolution&&(e.getViewport(A),this.material.uniforms.resolution.value.set(A.z,A.w))}},K=ne(),de=Math.tan(26*Math.PI/360),et={jasny:{kafelek:`#ffffff`,wygaszony:`#d3d8dd`,wybrany:`#ffedae`,bok:`#bcc5ce`,krawedz:`#d5dbe0`,glowne:`#c3cad1`,male:`#dde2e6`,woda:`#dbe8f2`,dzielnica:`#8f99a3`,cien:.16},ciemny:{kafelek:`#3a4249`,wygaszony:`#22272c`,wybrany:`#75601d`,bok:`#20262b`,krawedz:`#171b1f`,glowne:`#5b6670`,male:`#485159`,woda:`#2a3a47`,dzielnica:`#8a95a0`,cien:.5}},tt=()=>matchMedia(`(prefers-reduced-motion: reduce)`).matches,q=(e,t,n,r)=>tt()?t:t+(e-t)*Math.exp(-n*r);function J({punkty:e,kolor:t,grubosc:n}){let r=T.useMemo(()=>function(e,t,n){let r=new ue(new k().setPositions(e),new E({color:t,linewidth:n}));return r.raycast=()=>{},r.frustumCulled=!1,r}(e,t,n),[e,t,n]);return T.useEffect(()=>()=>{r.geometry.dispose(),r.material.dispose()},[r]),K.jsx(`primitive`,{object:r})}var Y=T.memo(function({kafelek:e,wysokosc:t,uniesiona:r,kolor:i,paleta:a,obrys:o,most:s,najedz:c,kliknij:l,children:u}){let d=T.useRef(null),f=g(e=>e.invalidate),m=r?t*1.75:t,{bryla:h,krawedz:v}=T.useMemo(()=>{let t=e.wielokaty.map(([e,...t])=>{let r=e=>e.map(([e,t])=>new S(e,-t)),i=new n(r(e));return i.holes.push(...t.map(e=>new n(r(e)))),i});return{bryla:new _(t,{depth:1,bevelEnabled:!1}).rotateX(-Math.PI/2),krawedz:e.wielokaty.flat().flatMap(e=>e.slice(1).flatMap(([t,n],r)=>[e[r][0],1,e[r][1],t,1,n]))}},[e]);return T.useEffect(()=>()=>h.dispose(),[h]),T.useEffect(()=>f(),[m,f]),T.useEffect(()=>{let{wysokosci:t}=s.current;return()=>{t.delete(e.id)}},[e.id,s]),p((t,n)=>{let r=d.current,i=q(r.scale.y,m,11,Math.min(n,.05)),a=Math.abs(i-m)<m*.004;r.scale.y=a?m:i,s.current.wysokosci.set(e.id,r.scale.y),a||f()},-2),K.jsxs(`group`,{ref:d,scale:[1,.3,1],children:[K.jsxs(`mesh`,{geometry:h,castShadow:!0,receiveShadow:!0,onPointerMove:t=>{t.stopPropagation(),c(e,t.nativeEvent)},onPointerOut:()=>c(null),onClick:t=>{t.stopPropagation(),t.delta<7&&l(e,t.point.x,t.point.z)},children:[K.jsx(`meshLambertMaterial`,{attach:`material-0`,color:i,polygonOffset:!0,polygonOffsetFactor:1,polygonOffsetUnits:2}),K.jsx(`meshLambertMaterial`,{attach:`material-1`,color:a.bok})]}),K.jsx(J,{punkty:v,kolor:a.krawedz,grubosc:o}),u]})});function X({odcinki:e,kolor:t,grubosc:n}){let r=T.useMemo(()=>e.flatMap(e=>{let t=[];for(let n=0;n<e.length;n+=2)t.push(te(e[n],e[n+1]));return t.slice(1).flatMap(([e,n],r)=>[t[r][0],1,t[r][1],e,1,n])}),[e]);return r.length?K.jsx(J,{punkty:r,kolor:t,grubosc:n}):null}function Z({wielokaty:e,kolor:t,y:r,krycie:i=1}){let a=T.useMemo(()=>{let t=e=>new n(e.map(([e,t])=>new S(e,-t)));return new b(e.filter(e=>(e[0]?.length??0)>3).map(([e,...n])=>{let r=t(e);return r.holes.push(...n.map(t)),r})).rotateX(-Math.PI/2)},[e]);return T.useEffect(()=>()=>a.dispose(),[a]),K.jsx(`mesh`,{geometry:a,"position-y":r,raycast:()=>{},children:K.jsx(`meshBasicMaterial`,{color:t,transparent:i<1,opacity:i,polygonOffset:!0,polygonOffsetFactor:0,polygonOffsetUnits:0})})}var Q=(e,t)=>{let n=[];for(let r=2;r<e.length;r+=2)n.push(e[r-2],t,e[r-1],e[r],t,e[r+1]);return n},nt=1.6,$=(e,t,n,r)=>Math.round(Math.min(r,Math.max(n,t/e)));function rt({tlo:e,paleta:t,widok:n,mpp:r}){let i=T.useMemo(()=>e.glowne.flatMap(e=>Q(e,1.604)),[e]),a=T.useMemo(()=>e.male.flatMap(e=>Q(e,1.603)),[e]);return K.jsxs(K.Fragment,{children:[e.woda.length>0&&K.jsx(Z,{wielokaty:e.woda,kolor:t.woda,y:1.601}),a.length>0&&n<14&&K.jsx(J,{punkty:a,kolor:t.male,grubosc:r>6?1.5:$(r,14,3,15)}),i.length>0&&K.jsx(J,{punkty:i,kolor:t.glowne,grubosc:r>22?1.5:$(r,22,3,20)})]})}function it({dzielnice:e,wybrana:t,paleta:n,akcent:r}){let i=T.useMemo(()=>e.flatMap(e=>e.obwody.flatMap(e=>Q(e.flat(),1.606))),[e]),a=T.useMemo(()=>t?.obwody.flatMap(e=>Q(e.flat(),1.608))??[],[t]),o=T.useMemo(()=>t?.obwody.map(e=>[e])??[],[t]);return K.jsxs(K.Fragment,{children:[t&&K.jsx(Z,{wielokaty:o,kolor:r,y:1.602,krycie:.12}),i.length>0&&K.jsx(J,{punkty:i,kolor:n.dzielnica,grubosc:1.25}),a.length>0&&K.jsx(J,{punkty:a,kolor:r,grubosc:3})]})}function at({most:e,plytka:n,poZmianie:r}){let{camera:i,size:a,invalidate:o}=g(),s=T.useRef({x:0,z:0,widok:0}),c=T.useMemo(()=>new t,[]);return T.useEffect(()=>{let t=e.current;t.odswiez=o,t.rzutuj=()=>{for(let{el:e,x:n,z:r,plytka:o,wzdluz:s}of t.znaczniki.values()){let l=t.wysokosci.get(o)??t.wysokosci.get(o.slice(0,2))??0,u=``;if(s){let[e,t]=s.map(([e,t])=>(c.set(e,l,t).project(i),[c.x*a.width,-c.y*a.height])),n=Math.atan2(t[1]-e[1],t[0]-e[0])*180/Math.PI;n>90&&(n-=180),n<=-90&&(n+=180),u=` rotate(${n.toFixed(1)}deg)`}c.set(n,l,r).project(i);let d=(c.x+1)/2*a.width,f=(1-c.y)/2*a.height;e.style.transform=`translate(${d.toFixed(1)}px, ${f.toFixed(1)}px)${u}`,e.style.visibility=Math.abs(c.x)>1.1||Math.abs(c.y)>1.15?`hidden`:`visible`}},s.current={x:0,z:0,widok:0},o()},[i,a,o,e,c]),p((t,c)=>{let l=e.current,u=Math.min(c,.05),{teraz:d,cel:f}=l,p=Math.exp(q(Math.log(d.widok),Math.log(f.widok),6,u)),m=d.widok-f.widok,h=Math.min(q(1,0,7,u),m>f.widok*.01?(p-f.widok)/m:1),g=f.x+(d.x-f.x)*h,_=f.z+(d.z-f.z)*h,v=Math.abs(p/f.widok-1)<.002&&Math.hypot(g-f.x,_-f.z)<f.widok*5e-4;l.teraz=v?{...f}:{x:g,z:_,widok:p};let y=n?l.wysokosci.get(n)??0:0,b=l.teraz.widok/2/de,x=i;x.position.set(l.teraz.x,y+b*re,l.teraz.z+b*Math.sin(ie)),x.lookAt(l.teraz.x,y,l.teraz.z),x.near=b*.1,x.far=b*6,x.updateProjectionMatrix(),x.updateMatrixWorld(),l.rzutuj();let S=s.current,C=Math.hypot(l.teraz.x-S.x,l.teraz.z-S.z);(Math.abs(l.teraz.widok/S.widok-1)>.05||C>l.teraz.widok*.12||v&&(S.widok!==l.teraz.widok||C>0))&&(s.current=l.teraz,r(l.teraz,a.height)),v||o()},-1),null}function ot({most:e,ciemny:t,aktywne:n,gmina:r,gminy:i,ulice:a,tlo:o,dzielnice:s,dzielnica:c,widok:l,px:u,najechany:d,wybrane:f,najedz:p,kliknij:m,poZmianie:h}){let g=et[t?`ciemny`:`jasny`],_=l<9,y=o!==null&&o.glowne.length+o.male.length>0,b={most:e,paleta:g,najedz:p,kliknij:m},x=(e,t)=>f(e)?g.wybrany:t?g.wygaszony:g.kafelek;return K.jsxs(v,{flat:!0,shadows:`percentage`,frameloop:`demand`,dpr:[1,2],camera:{fov:26,position:[0,1500,1e3]},"aria-hidden":`true`,children:[K.jsx(`ambientLight`,{intensity:2.35}),K.jsx(`directionalLight`,{position:[-400,900,350],intensity:.92,castShadow:!0,"shadow-mapSize":[2048,2048],"shadow-camera-left":-620,"shadow-camera-right":620,"shadow-camera-top":620,"shadow-camera-bottom":-620,"shadow-camera-near":200,"shadow-camera-far":2e3,"shadow-normalBias":1}),K.jsxs(`mesh`,{"rotation-x":-Math.PI/2,receiveShadow:!0,raycast:()=>{},children:[K.jsx(`planeGeometry`,{args:[3e3,3e3]}),K.jsx(`shadowMaterial`,{transparent:!0,opacity:g.cien})]}),ee.filter(e=>!(i&&e.id===n)).map(e=>K.jsx(Y,{...b,kafelek:e,wysokosc:r?.4:n?2:30,uniesiona:d===e.id,kolor:x(e.id,n!==null&&n!==e.id),obrys:n?2:3},e.id)),i?.map(e=>K.jsx(Y,{...b,kafelek:e,wysokosc:r===e.id?nt:r?1.58:6,uniesiona:d===e.id&&!r,kolor:x(e.id,r!==null&&r!==e.id),obrys:se(e.id).length?2:1.25,children:r===e.id&&a&&!y&&K.jsxs(K.Fragment,{children:[_&&K.jsx(X,{odcinki:a.male,kolor:g.male,grubosc:3}),K.jsx(X,{odcinki:a.glowne,kolor:g.glowne,grubosc:_?5:1.5})]})},e.id)),r&&y&&K.jsx(rt,{tlo:o,paleta:g,widok:l,mpp:w(l,u)}),r&&s.length>0&&K.jsx(it,{dzielnice:s,wybrana:c,paleta:g,akcent:`#f5b800`}),K.jsx(at,{most:e,plytka:r??null,poZmianie:h})]})}export{ot as default};