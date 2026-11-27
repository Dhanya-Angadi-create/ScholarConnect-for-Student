import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowLeft,
  BookmarkCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  ExternalLink,
  Flame,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  canUseFirestoreForCurrentUser,
  completeFocusSessionInFirestore,
  createFocusSessionInFirestore,
  subscribeFocusSessions,
  type FirestoreFocusSession,
  type SanctuaryMoodPreset,
} from '../lib/firestoreSync';
import {
  createArmillaryMonument,
  createCourtyardInstancedScenery,
  createCourtyardStoneTexture,
  createObservatoryPavilion,
  createRadialShadowTexture,
  createScholarshipBeacons,
  MOOD_PALETTES,
} from '../three/campusAssets';
import type { ScholarshipItem } from '../types/scholarship';

type CameraPresetId = 'overview' | 'oculus' | 'armillary' | 'plaza';

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: { label: 'Overview', pos: [16, 11.5, 18], target: [0, 2.2, 0] },
  oculus: { label: 'Pavilion Dome', pos: [8.5, 9.2, 10.5], target: [0, 5.2, 0] },
  armillary: { label: 'Armillary Core', pos: [3.2, 3.1, 4.1], target: [0, 2.7, 0] },
  plaza: { label: 'Scholarship Plaza', pos: [-13.5, 5.5, 14.5], target: [0, 1.5, 0] },
};

// Pre-allocated scratch math helpers outside the animation loop (Zero GC)
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();

interface CampusObservatory3DProps {
  scholarships: ScholarshipItem[];
  onBack: () => void;
  onSelectScholarship: (s: ScholarshipItem) => void;
  onToggleSave: (scholarshipId: number) => Promise<void>;
}

export function CampusObservatory3D({
  scholarships,
  onBack,
  onSelectScholarship,
  onToggleSave,
}: CampusObservatory3DProps) {
  const { user } = useAuth();
  const canvasMountRef = useRef<HTMLDivElement | null>(null);

  const [dockOpen, setDockOpen] = useState(true);
  const [mood, setMood] = useState<SanctuaryMoodPreset>('golden_campus');
  const [preset, setPreset] = useState<CameraPresetId>('overview');
  const [selectedBeacon, setSelectedBeacon] = useState<ScholarshipItem | null>(null);

  // Firestore Focus Sessions state
  const [sessions, setSessions] = useState<FirestoreFocusSession[]>([]);
  const [sessionTitle, setSessionTitle] = useState('');
  const [sessionBusy, setSessionBusy] = useState(false);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);

  // Mutable bridge refs so React state changes never tear down the WebGL canvas
  const moodRef = useRef<SanctuaryMoodPreset>(mood);
  const applyPresetRef = useRef<((p: CameraPresetId) => void) | null>(null);
  const applyMoodRef = useRef<((m: SanctuaryMoodPreset) => void) | null>(null);
  const onSelectBeaconRef = useRef<(s: ScholarshipItem | null) => void>(setSelectedBeacon);
  const scholarshipsRef = useRef<ScholarshipItem[]>(scholarships);

  useEffect(() => {
    moodRef.current = mood;
    applyMoodRef.current?.(mood);
  }, [mood]);

  useEffect(() => {
    onSelectBeaconRef.current = setSelectedBeacon;
  }, []);

  useEffect(() => {
    scholarshipsRef.current = scholarships;
  }, [scholarships]);

  useEffect(() => {
    if (!user || !canUseFirestoreForCurrentUser()) {
      setSessions([]);
      return;
    }
    const unsub = subscribeFocusSessions(
      (rows) => {
        setSessions(rows);
        setFirestoreError(null);
      },
      (err) => {
        setFirestoreError(err.message);
      }
    );
    return () => unsub();
  }, [user]);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    // 1. Software WebGL probe (read GPU renderer string, free context immediately)
    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = mount.clientWidth || window.innerWidth;
    const height = mount.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const initialPalette = MOOD_PALETTES[moodRef.current];
    scene.background = new THREE.Color(initialPalette.skyHex);
    scene.fog = new THREE.FogExp2(initialPalette.skyHex, initialPalette.fogDensity);

    // 2. Mandatory RoomEnvironment PMREM for realistic PBR reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 160);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 2.6;
    controls.maxDistance = 32;
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.update();

    // 3. Studio PBR Lighting Rig (warm key + cool Hemisphere fill + rim)
    const hemiLight = new THREE.HemisphereLight(
      initialPalette.hemiSky,
      initialPalette.hemiGround,
      initialPalette.hemiIntensity
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(initialPalette.keyColor, initialPalette.keyIntensity);
    keyLight.position.set(...initialPalette.keyPos);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(isSoftwareGl ? 512 : 2048, isSoftwareGl ? 512 : 2048);
    keyLight.shadow.camera.left = -18;
    keyLight.shadow.camera.right = 18;
    keyLight.shadow.camera.top = 18;
    keyLight.shadow.camera.bottom = -18;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 65;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(initialPalette.rimColor, 0.55);
    rimLight.position.set(-14, 10, -16);
    scene.add(rimLight);

    // 4. Ground Courtyard & Procedural Textures
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const stoneTex = createCourtyardStoneTexture(maxAniso);
    const shadowTex = createRadialShadowTexture();

    const groundGeo = new THREE.CircleGeometry(36, 48);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      roughness: 0.88,
      metalness: 0.04,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    scene.add(ground);

    // 5. Composite 3-12 Part Models & Instanced Scenery
    const pavilion = createObservatoryPavilion(isSoftwareGl, shadowTex);
    scene.add(pavilion.group);

    const armillary = createArmillaryMonument(isSoftwareGl);
    scene.add(armillary.group);

    const scenery = createCourtyardInstancedScenery();
    scene.add(scenery.group);

    const beaconsData = createScholarshipBeacons(scholarshipsRef.current, shadowTex, isSoftwareGl);
    scene.add(beaconsData.container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 6. Camera Preset Transition State & Raycaster
    let transitionActive = false;
    applyPresetRef.current = (nextPreset: CameraPresetId) => {
      const cfg = CAMERA_PRESETS[nextPreset];
      _camGoalPos.set(...cfg.pos);
      _camGoalTarget.set(...cfg.target);
      transitionActive = true;
    };

    const cancelTransition = () => {
      transitionActive = false;
    };
    controls.addEventListener('start', cancelTransition);

    applyMoodRef.current = (nextMood: SanctuaryMoodPreset) => {
      const p = MOOD_PALETTES[nextMood];
      scene.background = new THREE.Color(p.skyHex);
      scene.fog = new THREE.FogExp2(p.skyHex, p.fogDensity);
      keyLight.color.setHex(p.keyColor);
      keyLight.intensity = p.keyIntensity;
      keyLight.position.set(...p.keyPos);
      hemiLight.color.setHex(p.hemiSky);
      hemiLight.groundColor.setHex(p.hemiGround);
      hemiLight.intensity = p.hemiIntensity;
      rimLight.color.setHex(p.rimColor);
      scenery.lanternHeadMat.emissive.setHex(p.lanternEmissive);
      scenery.lanternHeadMat.emissiveIntensity = p.lanternIntensity;
    };

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const hitProxies = beaconsData.beacons.map((b) => b.hitProxy);

    let pointerDownX = 0;
    let pointerDownY = 0;
    const onPointerDown = (e: PointerEvent) => {
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (moved > 6) return; // Ignore orbit drags
      const rect = renderer.domElement.getBoundingClientRect();
      _rayMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _rayMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_rayMouse, camera);
      const hits = raycaster.intersectObjects(hitProxies, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.beaconIndex as number;
        const targetBeacon = beaconsData.beacons[idx];
        if (targetBeacon) {
          onSelectBeaconRef.current(targetBeacon.scholarship);
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!mount) return;
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // 7. Lossless Animation Loop with Software-WebGL Pacing
    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick(now: number) {
      if (disposed) return;
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      const elapsed = now * 0.001;

      // Animate armillary rings & knowledge crystal
      armillary.rings.forEach((ring, i) => {
        ring.rotation.y += dt * (0.28 + i * 0.14);
        ring.rotation.x += dt * (0.12 * (i % 2 === 0 ? 1 : -1));
      });
      armillary.coreMesh.rotation.y -= dt * 0.55;
      armillary.coreMesh.position.y = 2.25 + Math.sin(elapsed * 1.6) * 0.06;

      // Subtle hover float on scholarship beacon crystals
      for (let i = 0; i < beaconsData.beacons.length; i++) {
        const b = beaconsData.beacons[i];
        b.crystal.rotation.y += dt * 0.65;
        b.crystal.position.y = b.baseY + Math.sin(elapsed * 1.7 + b.phase) * 0.08;
        b.halo.rotation.z = Math.sin(elapsed * 1.2 + b.phase) * 0.18;
      }

      // Exponentially damped camera preset transitions
      if (transitionActive) {
        const factor = 1 - Math.exp(-5.5 * dt);
        camera.position.lerp(_camGoalPos, factor);
        controls.target.lerp(_camGoalTarget, factor);
        if (
          camera.position.distanceTo(_camGoalPos) < 0.05 &&
          controls.target.distanceTo(_camGoalTarget) < 0.05
        ) {
          camera.position.copy(_camGoalPos);
          controls.target.copy(_camGoalTarget);
          transitionActive = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(() => tick(performance.now()));
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      renderer.render(scene, camera);
      afterDraw(() => tick(performance.now()));
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', cancelTransition);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      envTex.dispose();
      stoneTex.dispose();
      shadowTex.dispose();
      groundGeo.dispose();
      groundMat.dispose();
      pavilion.disposables.forEach((d) => d.dispose());
      armillary.disposables.forEach((d) => d.dispose());
      beaconsData.disposables.forEach((d) => d.dispose());
      scenery.disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, []);

  const handlePresetClick = (next: CameraPresetId) => {
    setPreset(next);
    applyPresetRef.current?.(next);
  };

  const handleLogFocusSession = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = sessionTitle.trim();
    if (!title) return;
    setSessionBusy(true);
    setFirestoreError(null);
    try {
      await createFocusSessionInFirestore({
        title,
        moodPreset: mood,
        durationMinutes: 25,
        scholarshipSlug: selectedBeacon?.slug || '',
      });
      setSessionTitle('');
    } catch (err) {
      setFirestoreError(err instanceof Error ? err.message : 'Unable to save session.');
    } finally {
      setSessionBusy(false);
    }
  };

  return (
    <div className="relative w-full h-[calc(100vh-64px)] overflow-hidden bg-slate-900 select-none">
      {/* Isolated WebGL Canvas Container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* Minimal Top-Left Title & Exit Controls (no backdrop-blur over WebGL) */}
      <div className="absolute top-4 left-4 z-10 flex items-center gap-2.5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white shadow-lg transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back</span>
        </button>
        <div className="px-3.5 py-2 rounded-lg bg-slate-900/90 border border-slate-700 text-white shadow-lg">
          <div className="flex items-center gap-2">
            <Compass className="h-3.5 w-3.5 text-amber-400" />
            <span className="text-xs font-bold tracking-wide">
              3D Scholarship Observatory
            </span>
          </div>
          <p className="text-[11px] text-slate-300 mt-0.5">
            Drag to orbit · Click any crystal beacon to inspect
          </p>
        </div>
      </div>

      {/* Selected Scholarship Beacon Banner (Top-Center when clicked) */}
      {selectedBeacon && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 w-[min(480px,92vw)] rounded-xl bg-slate-900/95 border border-slate-700 p-4 text-white shadow-2xl">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                {selectedBeacon.category} · Deadline {selectedBeacon.applicationDeadline}
              </span>
              <h3 className="text-sm font-bold mt-0.5">{selectedBeacon.title}</h3>
              <p className="text-xs text-slate-300 mt-0.5">
                {selectedBeacon.providerName} · {selectedBeacon.financialBenefit}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedBeacon(null)}
              className="text-xs text-slate-400 hover:text-white px-2 py-1"
            >
              Close
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onSelectScholarship(selectedBeacon)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>View Details</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleSave(selectedBeacon.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-semibold text-white"
            >
              <BookmarkCheck className="h-3.5 w-3.5 text-emerald-400" />
              <span>{selectedBeacon.isSaved ? 'Saved' : 'Save Scholarship'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock (<= 15% footprint, zero backdrop-blur) */}
      <div
        className="fixed z-20 left-1/2 -translate-x-1/2 transition-transform duration-300"
        style={{
          bottom: '16px',
          width: 'min(920px, 94vw)',
          transform: dockOpen ? 'translate(-50%, 0)' : 'translate(-50%, calc(100% - 34px))',
        }}
      >
        <div className="flex justify-center mb-1.5">
          <button
            type="button"
            onClick={() => setDockOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg bg-slate-900/95 border border-b-0 border-slate-700 text-[11px] font-semibold text-slate-200 hover:text-white shadow"
          >
            {dockOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            <span>{dockOpen ? 'Hide Controls' : 'Show Controls'}</span>
          </button>
        </div>

        <div className="rounded-xl bg-slate-900/95 border border-slate-700 px-4 py-3 text-white shadow-2xl space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Camera Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-400 mr-1">View:</span>
              {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handlePresetClick(id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    preset === id
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {CAMERA_PRESETS[id].label}
                </button>
              ))}
            </div>

            {/* Lighting Moods */}
            <div className="flex flex-wrap items-center gap-1.5">
              <Sun className="h-3.5 w-3.5 text-amber-400" />
              {(Object.keys(MOOD_PALETTES) as SanctuaryMoodPreset[]).map((mId) => (
                <button
                  key={mId}
                  type="button"
                  onClick={() => setMood(mId)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    mood === mId
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {MOOD_PALETTES[mId].label}
                </button>
              ))}
            </div>
          </div>

          {/* Firestore Focus Milestone Logger */}
          <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
            {canUseFirestoreForCurrentUser() ? (
              <>
                <form onSubmit={handleLogFocusSession} className="flex items-center gap-2 flex-1 min-w-[240px]">
                  <Sparkles className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                  <input
                    type="text"
                    maxLength={120}
                    value={sessionTitle}
                    onChange={(e) => setSessionTitle(e.target.value)}
                    placeholder="Log 25m scholarship essay / document prep goal in Firestore..."
                    className="flex-1 px-2.5 py-1 rounded-md bg-slate-800 border border-slate-700 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <button
                    type="submit"
                    disabled={sessionBusy || !sessionTitle.trim()}
                    className="px-3 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-xs font-semibold text-white shrink-0"
                  >
                    {sessionBusy ? 'Saving...' : 'Add Goal'}
                  </button>
                </form>

                {sessions.length > 0 && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 text-slate-300">
                      <Flame className="h-3.5 w-3.5 text-amber-400" />
                      {sessions.filter((s) => !s.completed).length} active ·{' '}
                      {sessions.filter((s) => s.completed).length} done
                    </span>
                    {!sessions[0].completed && (
                      <button
                        type="button"
                        onClick={() => void completeFocusSessionInFirestore(sessions[0].id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] font-medium text-emerald-300"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        <span>Complete "{sessions[0].title.slice(0, 22)}"</span>
                      </button>
                    )}
                  </div>
                )}
              </>
            ) : (
              <p className="text-[11px] text-slate-400">
                Sign in with Google to save focus goals and scholarship bookmarks in Firestore.
              </p>
            )}
            {firestoreError && (
              <p className="w-full text-[11px] text-red-400">{firestoreError}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
