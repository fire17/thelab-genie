import { foundation } from './effects-foundation.js';
import { recursive } from './effects-recursive.js';
import { buildScrollSequence, moveSequenceSpan, MAX_SCROLL_POSITION, DEFAULT_MARKER_POSITIONS, DEFAULT_SPAN_SETTINGS } from './scroll-sequence.js';
import { createScrollPlayback } from './scroll-playback.js';
import { createGuideEditor } from './guide-editor.js';
import { createGuideHistory } from './guide-history.js';
import { createReverseScrollSmoother, LAMP_FADE_DURATION_MS } from './reverse-scroll.js';
import { migrateOneTimeDefaults, migrateEnabledDefaults } from './preferences.js';
import { fieldGeometry, layerTransform } from './field-geometry.js';
import { drawLayerFrames } from './layer-frames.js';
import { createLampReveal } from './lamp-reveal.js';
import { bindLampActivation } from './lamp-activation.js';

const studies = [...foundation, ...recursive];
const $ = id => document.getElementById(id);
const hero = $('hero');
const field = $('glyph-field');
const frameCanvas = $('layer-frames');
const frameContext = frameCanvas.getContext('2d',{alpha:true});
const heroCopy = $('hero-copy');
const isolationGuide = $('isolation-guide');
const heroTrack = $('hero-scroll-track');
const artworkWrap = document.querySelector('.artwork-wrap');
const sequenceMarkers = $('sequence-markers');
const wordElements = Object.fromEntries([...document.querySelectorAll('[data-word]')].map(el=>[el.dataset.word,el]));
const isolatedCopy = [...document.querySelectorAll('.isolation-copy')];
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
const defaults = { effect:8, depth:87, density:100, speed:100, characterSpeed:850, brightness:87, separated:true, lampFaded:false, isolated:true, referenceLine:false, scrollEffects:true, scrollWithPage:true, startOffset:0, intelligenceDistance:20, markerSpacing:10, lampEnd:70, referenceOffset:0, moveFollowing:false, markerPositions:{...DEFAULT_MARKER_POSITIONS}, spanSettings:structuredClone(DEFAULT_SPAN_SETTINGS), reappearanceMs:1000 };
const sequenceLimits = {startOffset:[0,200],intelligenceDistance:[2,200],markerSpacing:[2,40]};
const sequenceKeys = Object.keys(sequenceLimits);
const PREFERENCE_REVISION = 9;
const REVEAL_FEATHER = 18;
const REUNITED_DEPTH = 32;
const palette = ['#cfadff', '#a1d9f5', '#9de7d8'];
const weights = [.47, .21, .13, .09, .06, .04];
const LAYERS = 6;
const stepLabels = ['get a genie','make a wish','profit','create your reality','share the abundance','elevate & accend'];
const storageKey = 'lumen.hero.study.v1';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(storageKey) || '{}'); } catch {}
// Migrate the new ruler and scrolling mode without discarding existing tuning.
if(saved?.preferenceRevision===3) saved={...saved,preferenceRevision:4,scrollWithPage:true,startOffset:20,intelligenceDistance:10,markerSpacing:10};
if(saved?.preferenceRevision===4){
  saved={...saved,preferenceRevision:5,lampFaded:false,lampEnd:70,referenceOffset:0,moveFollowing:false,markerPositions:{}};
}
if(saved?.preferenceRevision===5){
  // Apply the three requested ruler changes without replacing other edited gaps.
  const markerIds=Object.keys(DEFAULT_MARKER_POSITIONS);
  const oldStart=Number.isFinite(+saved.startOffset)?+saved.startOffset:20;
  const oldSpan=Number.isFinite(+saved.intelligenceDistance)?+saved.intelligenceDistance:10;
  const oldGap=Number.isFinite(+saved.markerSpacing)?+saved.markerSpacing:10;
  const oldPositions=Object.fromEntries(markerIds.map((id,index)=>[id,index===0?oldStart:oldStart+oldSpan+(index-1)*oldGap]));
  const previous=buildScrollSequence({markerPositions:{...oldPositions,...saved.markerPositions}}).markerPositions;
  const markerPositions={};let position=0;
  markerIds.forEach((id,index)=>{
    if(index)position+=index===1?20:index===5?15:previous[id]-previous[markerIds[index-1]];
    markerPositions[id]=position;
  });
  saved={...saved,preferenceRevision:6,startOffset:0,intelligenceDistance:20,markerPositions};
}
if(saved?.preferenceRevision===6){
  saved={...saved,preferenceRevision:7,spanSettings:buildScrollSequence(saved).spanSettings,reappearanceMs:1000};
}
saved=migrateOneTimeDefaults(saved);
saved=migrateEnabledDefaults(saved);
if(saved?.preferenceRevision!==PREFERENCE_REVISION) saved={};
const bounded = (value, min, max, fallback) => Number.isFinite(+value) ? Math.max(min, Math.min(max, +value)) : fallback;
const savedBoolean = key => typeof saved[key]==='boolean'?saved[key]:defaults[key];
const params = new URLSearchParams(location.search);
const state = {
  // Open with the chosen default; explicit study links can still select another effect.
  effect: Math.round(bounded(params.get('effect') || defaults.effect,1,12,defaults.effect)),
  depth: bounded(saved.depth,0,100,defaults.depth),
  density: bounded(saved.density,10,100,defaults.density),
  speed: bounded(saved.speed,25,1000,defaults.speed),
  characterSpeed: bounded(saved.characterSpeed,0,1000,defaults.characterSpeed),
  brightness: bounded(saved.brightness,15,100,defaults.brightness),
  ...Object.fromEntries(['separated','isolated','referenceLine','scrollEffects','scrollWithPage','moveFollowing'].map(key=>[key,savedBoolean(key)])),
  ...Object.fromEntries(sequenceKeys.map(key=>[key,bounded(saved[key],sequenceLimits[key][0],MAX_SCROLL_POSITION,defaults[key])])),
  lampFaded:false,
  lampEnd:bounded(saved.lampEnd,2,MAX_SCROLL_POSITION,defaults.lampEnd),
  referenceOffset:bounded(saved.referenceOffset,-2000,2000,0),
  markerPositions:saved.markerPositions&&typeof saved.markerPositions==='object'?{...saved.markerPositions}:{},
  spanSettings:saved.spanSettings&&typeof saved.spanSettings==='object'?structuredClone(saved.spanSettings):null,
  reappearanceMs:bounded(saved.reappearanceMs,0,3000,defaults.reappearanceMs),
  paused: reducedMotion.matches,
  focus:false, touring:false,
};
let width=0, height=0, ratio=1, time=12, characterTime=12, lifecycleTime=12, previous=0, dirty=true;
let canvasWidth=0, horizontalPadding=0, fieldBounds={left:0,right:0,width:0};
let frameWidth=0, frameHeight=0, frameRatio=1;
let depthNow=state.depth/100, separationNow=state.separated?1:0, fade=1;
let pointer={x:0,y:0}, pointerTarget={x:0,y:0};
let previousDepth=REUNITED_DEPTH, toastTimeout, tourElapsed=0, frameId;
let guideFrame=0, guideNeedsMeasure=true, guideAnchorY=0;
let scrollSequence=null, lampOverride=null, lastLampScrollY=window.scrollY;
let snapScrollPresentation=true, pendingLampSeed=null;
const returnSmoother=createReverseScrollSmoother({durationMs:defaults.reappearanceMs});
const scrollPlayback=createScrollPlayback();
const lampReveal=createLampReveal();
let lampRevealEngaged=false, lampRevealRunning=false;
let previewingSequence=false, previewScrollPosition=0;
let guideEditor=null, guideHistory=null, editingGuides=false;
const guideNodes=new Map(), checkpointNodes=new Map();
const canvases=[];
for(let layer=LAYERS-1;layer>=0;layer--){
  const canvas=document.createElement('canvas');
  canvas.className='glyph-plane';
  canvas.dataset.layer=String(layer+1);
  field.append(canvas);
  canvases[layer]={canvas,ctx:canvas.getContext('2d',{alpha:true})};
}

function persist(){
  try { localStorage.setItem(storageKey,JSON.stringify({...Object.fromEntries(Object.keys(defaults).filter(key=>!['effect','lampFaded'].includes(key)).map(key=>[key,state[key]])),preferenceRevision:PREFERENCE_REVISION,guideHistory:guideHistory?.serialize()})); } catch {}
}
function toast(message){
  clearTimeout(toastTimeout);
  $('toast').textContent=message;
  $('toast').classList.add('visible');
  toastTimeout=setTimeout(()=>$('toast').classList.remove('visible'),3000);
}
function syncRange(id,value){
  const control=$(id);
  if(sequenceKeys.includes(id)) control.max=Math.max(sequenceLimits[id][1],value);
  control.value=value;
  control.style.setProperty('--value',`${(value-control.min)/(control.max-control.min)*100}%`);
  $(`${id}-value`).textContent=sequenceKeys.includes(id)?`${value} px`:id==='speed'||id==='characterSpeed'?`${Number((value/100).toFixed(2))}×`:`${value}%`;
  if(sequenceKeys.includes(id)) control.setAttribute('aria-valuetext',`${value} pixels of scrolling`);
  if(id==='speed'||id==='characterSpeed'){
    const multiplier=Number((value/100).toFixed(2));
    control.setAttribute('aria-valuetext',`${multiplier} times speed`);
    const focusId=id==='speed'?'focus-speed':'focus-character-speed';
    const focusControl=$(focusId);
    focusControl.value=value;
    focusControl.style.setProperty('--value',`${(value-focusControl.min)/(focusControl.max-focusControl.min)*100}%`);
    focusControl.setAttribute('aria-valuetext',`${multiplier} times speed`);
    $(`${focusId}-value`).textContent=`${multiplier}×`;
    if(id==='speed'){
      for(const button of document.querySelectorAll('[data-speed]')){
        button.setAttribute('aria-pressed',String(Number(button.dataset.speed)===value));
      }
    }
  }
}
function setSpeed(value){
  state.speed=bounded(value,25,1000,defaults.speed);
  syncRange('speed',state.speed);dirty=true;persist();
}
function setCharacterSpeed(value){
  state.characterSpeed=bounded(value,0,1000,defaults.characterSpeed);
  syncRange('characterSpeed',state.characterSpeed);dirty=true;persist();
}
function syncControls(){
  for(const id of ['depth','density','speed','characterSpeed','brightness',...sequenceKeys]) syncRange(id,state[id]);
  syncReappearanceControl();
  document.body.classList.toggle('is-paused',state.paused);
  $('pause-button').setAttribute('aria-pressed',String(state.paused));
  $('pause-button').setAttribute('aria-label',state.paused?'Resume animation':'Pause animation');
  $('focus-pause').textContent=state.paused?'Play':'Pause';
  $('tour-button').setAttribute('aria-pressed',String(state.touring));
  $('tour-button').textContent=state.touring?'Stop tour':'Play all studies';
  syncSequenceRanges();
}
function syncReappearanceControl(){
  const control=$('reappearanceMs');
  control.value=state.reappearanceMs;
  control.style.setProperty('--value',`${state.reappearanceMs/30}%`);
  const label=state.reappearanceMs===0?'Off':`${Number((state.reappearanceMs/1000).toFixed(1))} s`;
  $('reappearanceMs-value').textContent=label;
  control.setAttribute('aria-valuetext',state.reappearanceMs===0?'No minimum reappearance time':`${label} minimum for a full reappearance`);
}
const tabButtons=studies.map(study=>{
  const button=document.createElement('button');
  button.className='study-tab';
  button.id=`study-tab-${study.id}`;
  button.setAttribute('role','tab');
  button.setAttribute('aria-controls','study-panel');
  const index=document.createElement('span');
  index.className='tab-index';
  index.textContent=String(study.id).padStart(2,'0');
  const name=document.createElement('span');
  name.textContent=study.name;
  button.append(index,name);
  button.addEventListener('click',()=>selectStudy(study.id));
  $('study-tabs').append(button);
  return button;
});

function selectStudy(id,{announce=true,fromTour=false}={}){
  state.effect=((id-1+studies.length)%studies.length)+1;
  if(state.touring&&!fromTour){state.touring=false;syncControls();}
  const study=studies[state.effect-1];
  for(const [i,tab] of tabButtons.entries()){
    const selected=i===state.effect-1;
    tab.setAttribute('aria-selected',String(selected));
    tab.tabIndex=selected?0:-1;
  }
  $('study-panel').setAttribute('aria-labelledby',`study-tab-${state.effect}`);
  $('study-kicker').textContent=study.kicker;
  $('study-name').textContent=study.name;
  $('study-description').textContent=study.description;
  $('study-description').title=study.detail;
  $('hero-study-name').textContent=study.name;
  $('focus-study-name').textContent=study.name;
  $('character-speed-panel').hidden=study.id!==8;
  $('focus-character-control').hidden=study.id!==8;
  $('hero-study-count').textContent=`${String(state.effect).padStart(2,'0')} / 12`;
  $('study-tags').replaceChildren(...study.tags.map(tag=>{const span=document.createElement('span');span.textContent=tag;return span;}));
  if(announce) $('study-announcement').textContent=`Study ${state.effect} of 12. ${study.name}. ${study.description}`;
  time=12;characterTime=12;lifecycleTime=12;fade=state.paused||reducedMotion.matches?1:.55;dirty=true;tourElapsed=0;
  persist();
}

function setPaused(paused){
  state.paused=paused;
  if(paused) state.touring=false;
  syncControls();dirty=true;
}
function setSeparated(separated){
  if(separated){previousDepth=state.depth;state.depth=87;}
  else state.depth=previousDepth;
  state.separated=separated;
  syncViewControls();
  syncRange('depth',state.depth);dirty=true;persist();
}
function syncLampControl(progress){
  const faded=progress>.001;
  state.lampFaded=faded;
  document.body.classList.toggle('is-lamp-faded',faded);
  $('lamp-button').setAttribute('aria-pressed',String(faded));
  $('lamp-button').querySelector('span').textContent=faded?'Restore lamp':'Fade lamp';
}
function setLampFaded(faded){
  state.lampFaded=faded;
  lampOverride=faded?1:0;
  artworkWrap.style.setProperty('--lamp-override',lampOverride);
  document.body.classList.add('lamp-manual-override');
  syncLampControl(lampOverride);
}
function resumeScrollLamp(){
  lampOverride=null;
  artworkWrap.style.removeProperty('--lamp-override');
  document.body.classList.remove('lamp-manual-override');
}
function cancelLampReveal(){
  lampReveal.cancel();lampRevealEngaged=false;lampRevealRunning=false;
  document.body.classList.remove('lamp-reveal-on');
}
function setReferenceLine(visible){
  if(!visible&&editingGuides) guideEditor?.close();
  state.referenceLine=visible;
  isolationGuide.hidden=!visible;
  sequenceMarkers.hidden=!visible;
  $('reference-line-button').setAttribute('aria-pressed',String(visible));
  $('reference-line-button').textContent=visible?'Hide guides':'Show guides';
  persist();
}
function scheduleGuideUpdate(measure=false,immediate=false){
  if(measure){guideNeedsMeasure=true;snapScrollPresentation=true;}
  if(immediate)snapScrollPresentation=true;
  if(!guideFrame) guideFrame=requestAnimationFrame(updateIsolationGuide);
}
function sequenceSettings(){
  return {...Object.fromEntries(sequenceKeys.map(key=>[key,state[key]])),markerPositions:state.markerPositions,lampEnd:state.lampEnd,spanSettings:state.spanSettings};
}
function captureGuideSettings(){
  return {...Object.fromEntries(sequenceKeys.map(key=>[key,state[key]])),lampEnd:scrollSequence.lampEnd,referenceOffset:state.referenceOffset,markerPositions:{...scrollSequence.markerPositions},spanSettings:structuredClone(scrollSequence.spanSettings)};
}
function applyGuideSettings(settings){
  guideAnchorY+=settings.referenceOffset-state.referenceOffset;
  state.referenceOffset=settings.referenceOffset;
  for(const key of sequenceKeys)state[key]=settings[key];
  state.markerPositions={...settings.markerPositions};state.lampEnd=settings.lampEnd;
  adoptGuideSpans(settings.spanSettings||buildScrollSequence(settings).spanSettings);
}
function commitGuideChange(){
  const changed=guideHistory?.commit(captureGuideSettings())||false;
  persist();guideEditor?.refresh();
  return changed;
}
function undoGuides(){
  const settings=guideHistory?.undo();
  if(!settings)return false;
  applyGuideSettings(settings);persist();guideEditor?.refresh();return true;
}
function redoGuides(){
  const settings=guideHistory?.redo();
  if(!settings)return false;
  applyGuideSettings(settings);persist();guideEditor?.refresh();return true;
}
function resetGuides(){
  applyGuideSettings({...Object.fromEntries(sequenceKeys.map(key=>[key,defaults[key]])),lampEnd:defaults.lampEnd,referenceOffset:defaults.referenceOffset,markerPositions:{...DEFAULT_MARKER_POSITIONS},spanSettings:structuredClone(DEFAULT_SPAN_SETTINGS)});
  const changed=commitGuideChange();
  toast(changed?'Guides reset to defaults. Undo can restore your previous layout.':'Guides are already at their defaults.');
  return changed;
}
function syncSequenceRanges(){
  if(!scrollSequence)return;
  state.spanSettings=structuredClone(scrollSequence.spanSettings);
  state.markerPositions={...scrollSequence.markerPositions};state.lampEnd=scrollSequence.lampEnd;
  const textSpans=scrollSequence.spans.filter(span=>span.kind!=='lamp');
  state.startOffset=scrollSequence.spanSettings['intelligence-peak'].start;
  state.intelligenceDistance=scrollSequence.firstEnd-state.startOffset;
  const gaps=textSpans.slice(1).map(span=>span.end-span.start);
  const uniform=gaps.every(gap=>Math.abs(gap-gaps[0])<.01)&&textSpans.slice(1).every((span,index)=>span.start===textSpans[index].end);
  if(uniform)state.markerSpacing=gaps[0];
  for(const id of sequenceKeys)syncRange(id,state[id]);
  if(!uniform){
    $('markerSpacing-value').textContent='Custom';
    $('markerSpacing').setAttribute('aria-valuetext','Custom areas; change this control to arrange equal sequential spans');
  }
}
function adoptGuideSpans(spanSettings){
  state.spanSettings=structuredClone(spanSettings);
  scrollSequence=buildScrollSequence(sequenceSettings());
  syncSequenceRanges();scheduleGuideUpdate(true);
}
function moveGuide({id,part='body',delta,snapshot}){
  if(!snapshot?.sequence)return {delta:0,affectedIds:[]};
  if(id!=='reference'){
    const result=moveSequenceSpan(snapshot.sequence,id,part,Math.round(delta),{moveFollowing:snapshot.moveFollowing});
    adoptGuideSpans(result.spanSettings);
    return result;
  }
  // The reference stays fixed to the viewport. In independent mode, compensate
  // every trigger offset so the page-attached lines stay physically in place.
  let minimum=24-snapshot.referenceTop;
  let maximum=snapshot.viewportHeight-64-snapshot.referenceTop;
  if(!snapshot.moveFollowing){
    minimum=Math.max(minimum,...snapshot.sequence.spans.map(span=>span.end-MAX_SCROLL_POSITION));
    maximum=Math.min(maximum,...snapshot.sequence.spans.map(span=>span.start));
  }
  const actual=Math.max(minimum,Math.min(maximum,Math.round(delta)));
  const compensation=snapshot.moveFollowing?0:actual;
  state.referenceOffset=snapshot.referenceOffset+actual;
  guideAnchorY=snapshot.referenceTop+actual;
  const spans=Object.fromEntries(snapshot.sequence.spans.map(span=>[span.id,{start:span.start-compensation,end:span.end-compensation,oneTime:span.oneTime,enabled:span.enabled}]));
  adoptGuideSpans(spans);
  return {delta:actual,affectedIds:snapshot.moveFollowing?['reference',...snapshot.sequence.spans.map(span=>span.id)]:['reference']};
}
function setSequenceRange(id,value){
  const sequence=scrollSequence||buildScrollSequence(sequenceSettings());
  if(id==='startOffset'||id==='intelligenceDistance'){
    const selected=sequence.spanSettings['intelligence-peak'];
    const part=id==='startOffset'?'body':'end';
    const delta=id==='startOffset'?value-selected.start:value-(selected.end-selected.start);
    const result=moveSequenceSpan(sequence,'intelligence-peak',part,delta,{moveFollowing:true});
    adoptGuideSpans(result.spanSettings);
  }else{
    const ordered=sequence.spans.filter(span=>span.kind!=='lamp');
    if(MAX_SCROLL_POSITION-sequence.firstEnd<2*(ordered.length-1)){
      syncSequenceRanges();toast('Move the Intelligence finish earlier to make room for sequential areas.');return;
    }
    const gap=Math.max(2,Math.min(value,Math.floor((MAX_SCROLL_POSITION-sequence.firstEnd)/(ordered.length-1))));
    const spans=structuredClone(sequence.spanSettings);let start=sequence.firstEnd;
    for(const span of ordered.slice(1)){spans[span.id]={...spans[span.id],start,end:start+gap};start+=gap;}
    adoptGuideSpans(spans);
  }
}
function updateIsolationGuide(now=performance.now()){
  guideFrame=0;
  if(guideNeedsMeasure){
    const copyBox=heroCopy.getBoundingClientRect();
    const eyebrowBox=$('hero-eyebrow').getBoundingClientRect();
    const firstWordBox=wordElements.intelligence.getBoundingClientRect();
    const heroBox=hero.getBoundingClientRect();
    const trackBox=heroTrack.getBoundingClientRect();
    const trackTop=trackBox.top+window.scrollY;
    const inset=parseFloat(getComputedStyle(heroCopy).paddingLeft)||0;
    // Recover natural document geometry even while the hero is sticky.
    guideAnchorY=trackTop+(eyebrowBox.bottom+firstWordBox.top)/2-heroBox.top+state.referenceOffset;
    // Typography anchors only the red guide. All stages use editable pixel spans.
    scrollSequence=buildScrollSequence(sequenceSettings());
    syncSequenceRanges();
    heroTrack.style.setProperty('--hero-base-height',`${heroBox.height}px`);
    heroTrack.style.setProperty('--sequence-extra',`${scrollSequence.stickyDistance}px`);
    hero.style.setProperty('--hero-pin-top',`${trackTop-scrollSequence.firstEnd}px`);
    document.body.style.setProperty('--sequence-total',`${scrollSequence.totalEnd}px`);
    artworkWrap.style.setProperty('--lamp-scroll-end',`${scrollSequence.lampEnd}px`);
    for(const word of scrollSequence.words){
      const el=wordElements[word.id];
      el.dataset.reveal=word.reveal||'fade';
      el.dataset.persistent=String(!!word.persistent);
      el.style.setProperty('--word-peak',word.peak);
      el.style.setProperty('--word-return-target',word.returnOpacity??'var(--isolation-dim)');
      for(const [property,value] of [['reveal-start',word.revealStart],['reveal-end',word.revealEnd],['fade-start',word.fadeStart],['fade-end',word.fadeEnd]]){
        if(value==null) el.style.removeProperty(`--${property}`);
        else el.style.setProperty(`--${property}`,`${value}px`);
      }
    }
    const left=copyBox.left+inset;
    const lineWidth=Math.max(0,heroBox.right-copyBox.left-2*inset);
    isolationGuide.style.top=`${guideAnchorY}px`;
    isolationGuide.style.left=`${left}px`;
    isolationGuide.style.width=`${lineWidth}px`;
    isolationGuide.classList.add('is-ready');
    renderSequenceMarkers(left-trackBox.left,lineWidth,guideAnchorY-trackTop);
    guideNeedsMeasure=false;
  }
  if((state.scrollEffects||lampRevealEngaged)&&scrollSequence){
    const position=Math.max(0,window.scrollY);
    const dim=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--isolation-dim'));
    const touch=lampReveal.sample(scrollSequence,now);
    lampRevealRunning=touch.active;
    const target=scrollPlayback.sample(scrollSequence,state.scrollEffects?position:0,dim,{record:!editingGuides&&!previewingSequence,revealProgress:touch.progress});
    // A touch can also relight a previously returned word. Its recorded return
    // history remains intact. The touch run finishes through a scroll gesture;
    // subsequent scrolling resumes the normal return phases.
    for(const word of scrollSequence.words){
      const progress=touch.progress[`${word.id}-peak`]??0;
      if(progress<=0)continue;
      const value=target.words[word.id];
      value.fade*=1-progress;
      const revealed=dim+(word.peak-dim)*(word.reveal==='fade'?value.reveal:1);
      value.opacity=revealed+((word.returnOpacity??dim)-revealed)*value.fade;
    }
    const copyReveal=Math.max(0,...Object.values(touch.progress));
    const copyTargets=isolatedCopy.map((el,index)=>{
      const height=el.getBoundingClientRect().height;
      const edge=state.isolated?guideAnchorY-el.getBoundingClientRect().top:height+REVEAL_FEATHER/2;
      const reveal=Math.max(copyReveal,Math.max(0,Math.min(1,(edge+REVEAL_FEATHER/2)/(height+REVEAL_FEATHER))));
      const id=`copy-${index}`;
      target.words[id]={reveal,fade:0,opacity:1,cut:reveal*100};
      return {id,el,height,peak:1,reveal:'wipe',persistent:true};
    });
    const presentationSequence={...scrollSequence,words:[...scrollSequence.words,...copyTargets.map(({id,peak,reveal,persistent})=>({id,peak,reveal,persistent}))]};
    const directWords=scrollSequence.words.filter(word=>(touch.progress[`${word.id}-peak`]??0)>0).map(word=>word.id);
    if(copyReveal>0)directWords.push(...copyTargets.map(({id})=>id));
    const sample=returnSmoother.update(presentationSequence,target,{scroll:position,now,dim,durationMs:state.reappearanceMs,immediate:snapScrollPresentation||editingGuides||previewingSequence||reducedMotion.matches||document.hidden,lampSeed:pendingLampSeed,directWords});
    snapScrollPresentation=false;pendingLampSeed=null;
    for(const word of scrollSequence.words){
      const value=sample.words[word.id],el=wordElements[word.id];
      el.style.setProperty('--word-reveal',value.reveal);
      el.style.setProperty('--word-return',value.fade);
      el.style.setProperty('--word-opacity',value.opacity);
    }
    artworkWrap.style.setProperty('--lamp-scroll',sample.lampProgress);
    for(const {id,el,height} of copyTargets){
      const value=sample.words[id];
      el.style.setProperty('--copy-paint-opacity',value.opacity);
      el.style.setProperty('--isolation-reveal-edge',`${value.reveal*(height+REVEAL_FEATHER)-REVEAL_FEATHER/2}px`);
    }
    document.body.dataset.returnActive=String(sample.active);
    syncLampControl(lampOverride??sample.lampProgress);
    $('reference-label').textContent=`Reference · ${Math.round(position)} px`;
    for(const el of sequenceMarkers.children){
      const progress=target.spanProgress[el.dataset.guideId]??0;
      el.dataset.phase=el.dataset.enabled==='false'?'disabled':progress>=1?'complete':progress>0?'active':'pending';
      el.dataset.passed=String(progress>=1);
      el.style.setProperty('--span-progress',progress);
    }
    if(sample.active||touch.active)scheduleGuideUpdate();
  } else {
    snapScrollPresentation=true;pendingLampSeed=null;
    document.body.dataset.returnActive='false';
    artworkWrap.style.setProperty('--lamp-scroll',0);
    syncLampControl(lampOverride??0);
    for(const el of isolatedCopy){
      el.style.setProperty('--copy-paint-opacity',1);
      el.style.setProperty('--isolation-reveal-edge',`${-REVEAL_FEATHER/2}px`);
    }
    $('reference-label').textContent='Reference';
  }
  guideEditor?.refresh();
}
function renderSequenceMarkers(left,width,anchorTop){
  const validIds=new Set(scrollSequence.spans.map(marker=>marker.id));
  for(const [index,marker] of scrollSequence.spans.entries()){
    let line=guideNodes.get(marker.id);
    if(!line){
      line=document.createElement('div');line.className='sequence-marker sequence-area';
      line.dataset.guideId=marker.id;line.dataset.marker=marker.id;line.dataset.guidePart='body';
      for(const part of ['start','end']){
        const edge=document.createElement('button');edge.type='button';edge.className=`guide-span-edge guide-span-${part}`;
        edge.dataset.guideId=marker.id;edge.dataset.guidePart=part;edge.setAttribute('aria-pressed','false');
        const label=document.createElement('span');label.className='guide-edge-label';edge.append(label);line.append(edge);
      }
      const handle=document.createElement('button');handle.type='button';handle.className='guide-handle guide-area-handle';
      handle.dataset.guideId=marker.id;handle.dataset.guidePart='body';handle.setAttribute('aria-pressed','false');
      line.append(handle);guideNodes.set(marker.id,line);sequenceMarkers.append(line);
    }
    line.dataset.scroll=marker.end;line.dataset.start=marker.start;line.dataset.oneTime=String(marker.oneTime);line.dataset.enabled=String(marker.enabled);
    line.style.setProperty('--marker-color',marker.color);
    line.style.top=`${anchorTop+marker.start}px`;line.style.height=`${marker.end-marker.start}px`;
    line.style.left=`${left}px`;line.style.width=`${width}px`;
    line.style.setProperty('--guide-lane',index%6);
    for(const part of ['start','end']){
      const edge=line.querySelector(`.guide-span-${part}`);
      edge.setAttribute('aria-label',`Drag ${marker.label} ${part}, ${Math.round(marker[part])} pixels`);
      edge.querySelector('span').textContent=`${marker.id==='intelligence-peak'&&part==='start'?'00 · ':''}${part.toUpperCase()} ${Math.round(marker[part])}`;
    }
    const handle=line.querySelector('.guide-handle');
    handle.textContent=marker.id==='lamp-end'?'LAMP':marker.code;
    handle.setAttribute('aria-label',`Select ${marker.label} area${marker.enabled?'':' (disabled)'}`);
    handle.title=`${marker.label} · ${Math.round(marker.start)}–${Math.round(marker.end)} px${marker.enabled?'':' · Disabled'}${marker.oneTime?' · One time':''} · Drag to move the whole area`;
    let button=checkpointNodes.get(marker.id);
    if(!button){
      button=document.createElement('button');button.type='button';button.dataset.marker=marker.id;
      const label=document.createElement('span');label.className='checkpoint-name';
      const distance=document.createElement('span');distance.className='checkpoint-distance';
      button.append(label,distance);
      button.addEventListener('click',()=>{
        guideEditor.open(marker.id);
        const current=scrollSequence.spans.find(item=>item.id===marker.id);
        if(current)previewSequenceAt(current.end);
      });
      checkpointNodes.set(marker.id,button);$('sequence-checkpoints').append(button);
    }
    button.style.setProperty('--marker-color',marker.color);
    button.dataset.enabled=String(marker.enabled);
    button.querySelector('.checkpoint-name').textContent=`${marker.code} · ${marker.label}`;
    button.querySelector('.checkpoint-distance').textContent=`${Math.round(marker.start)}–${Math.round(marker.end)} px${marker.enabled?(marker.oneTime?' · Once':''):' · Disabled'}`;
    button.setAttribute('aria-label',`Edit ${marker.label}${marker.enabled?'':' (disabled)'}`);
  }
  for(const [id,line] of guideNodes)if(!validIds.has(id)){line.remove();guideNodes.delete(id);}
  for(const [id,button] of checkpointNodes)if(!validIds.has(id)){button.remove();checkpointNodes.delete(id);}
}
function previewSequenceAt(position=0){
  cancelLampReveal();
  resumeScrollLamp();
  previewingSequence=true;previewScrollPosition=position;
  state.scrollEffects=true;setIsolated(true);
  requestAnimationFrame(()=>{
    window.scrollTo({top:position,behavior:'instant'});
    previewScrollPosition=window.scrollY;
    if(guideFrame)cancelAnimationFrame(guideFrame);
    snapScrollPresentation=true;
    updateIsolationGuide();
  });
}
function configureScrollAnimation(){
  // One presentation clock owns both directions, so a compositor timeline
  // cannot flash a skipped phase before the upward return has been filtered.
  document.body.classList.remove('native-scroll');
  scheduleGuideUpdate(true);
}
function setFocus(focused){
  state.focus=focused;
  if(!focused&&state.touring){state.touring=false;syncControls();}
  document.body.classList.toggle('is-focus',focused);
  $('focus-button').setAttribute('aria-pressed',String(focused));
  window.scrollTo({top:0,behavior:'instant'});
  scheduleGuideUpdate(true);
  if(focused) $('focus-exit').focus({preventScroll:true});
  else $('site-menu-button').focus({preventScroll:true});
  requestAnimationFrame(resize);
}
function syncViewControls(){
  document.body.classList.toggle('is-separated',state.separated);
  document.body.classList.toggle('background-only',state.isolated);
  document.body.classList.toggle('sequence-active',state.isolated&&state.scrollEffects);
  document.body.classList.toggle('scroll-effects-on',state.scrollEffects);
  document.body.classList.toggle('scroll-with-page',state.scrollWithPage);
  document.body.classList.toggle('hold-sections',!state.scrollWithPage);
  $('separate-button').setAttribute('aria-pressed',String(state.separated));
  $('separate-button').querySelector('span').textContent=state.separated?'Reunite layers':'Separate layers';
  $('art-button').setAttribute('aria-pressed',String(state.isolated));
  $('art-button').textContent=state.isolated?'Restore view':'Isolate background';
  $('scroll-effects-button').setAttribute('aria-pressed',String(state.scrollEffects));
  $('scroll-page-button').setAttribute('aria-pressed',String(state.scrollWithPage));
  $('scroll-effects-status').textContent=state.scrollEffects?'On':'Off';
  $('scroll-page-status').textContent=state.scrollWithPage?'On':'Off';
}
function changeViewSetting(key,value){
  const control=document.activeElement?.closest('#studies')?document.activeElement:null;
  const previousTop=control?.getBoundingClientRect().top;
  state[key]=value;syncViewControls();
  scheduleGuideUpdate(true);
  if(control&&window.scrollY>0){
    requestAnimationFrame(()=>{
      const change=control.getBoundingClientRect().top-previousTop;
      if(Math.abs(change)>.5) window.scrollTo({top:window.scrollY+change,behavior:'instant'});
    });
  }
  dirty=true;persist();
}
function setIsolated(isolated){
  changeViewSetting('isolated',isolated);
}
function reset(){
  guideEditor?.close();
  Object.assign(state,defaults,{touring:false,markerPositions:{},spanSettings:structuredClone(DEFAULT_SPAN_SETTINGS)});
  scrollPlayback.reset();lampReveal.reset();cancelLampReveal();previewingSequence=false;
  scrollSequence=buildScrollSequence(sequenceSettings());
  previousDepth=REUNITED_DEPTH;depthNow=state.depth/100;separationNow=1;
  syncViewControls();
  resumeScrollLamp();
  setReferenceLine(state.referenceLine);
  pointerTarget={x:0,y:0};pointer={x:0,y:0};
  selectStudy(defaults.effect,{announce:false});syncControls();
  scheduleGuideUpdate(true);dirty=true;commitGuideChange();toast('Your Memory lattice starting preset is restored.');
}
for(const id of ['depth','density','speed','characterSpeed','brightness',...sequenceKeys]){
  $(id).addEventListener('input',event=>{
    if(sequenceKeys.includes(id)){setSequenceRange(id,Number(event.target.value));return;}
    state[id]=Number(event.target.value);
    syncRange(id,state[id]);dirty=true;persist();
  });
  if(sequenceKeys.includes(id))$(id).addEventListener('change',commitGuideChange);
}
$('focus-speed').addEventListener('input',event=>setSpeed(Number(event.target.value)));
$('focus-character-speed').addEventListener('input',event=>setCharacterSpeed(Number(event.target.value)));
for(const button of document.querySelectorAll('[data-speed]')){
  button.addEventListener('click',()=>setSpeed(Number(button.dataset.speed)));
}
$('pause-button').addEventListener('click',()=>setPaused(!state.paused));
$('focus-pause').addEventListener('click',()=>setPaused(!state.paused));
$('reset-button').addEventListener('click',reset);
$('reset-guides-button').addEventListener('click',()=>{guideEditor?.finishInteraction();resetGuides();});
$('replay-sequence-button').addEventListener('click',()=>{
  guideEditor?.finishInteraction();guideEditor?.close();scrollPlayback.reset();previewSequenceAt(0);
  toast('One-time animations are ready to play again. Scroll to begin.');
});
$('reappearanceMs').addEventListener('input',event=>{
  state.reappearanceMs=bounded(event.target.value,0,3000,defaults.reappearanceMs);
  syncReappearanceControl();scheduleGuideUpdate(false,true);persist();
});
$('separate-button').addEventListener('click',()=>setSeparated(!state.separated));
$('lamp-button').addEventListener('click',()=>setLampFaded($('lamp-button').getAttribute('aria-pressed')!=='true'));
bindLampActivation($('lamp-trigger'),{activate:()=>{
  if(editingGuides||!scrollSequence)return;
  if(!lampReveal.start(scrollSequence,performance.now(),{reducedMotion:reducedMotion.matches}))return;
  lampRevealEngaged=true;lampRevealRunning=true;previewingSequence=false;
  document.body.classList.add('lamp-reveal-on');
  scheduleGuideUpdate();
}});
$('focus-button').addEventListener('click',()=>setFocus(!state.focus));
$('focus-exit').addEventListener('click',()=>setFocus(false));
$('preview-study').addEventListener('click',()=>setFocus(true));
$('focus-prev').addEventListener('click',()=>selectStudy(state.effect-1));
$('focus-next').addEventListener('click',()=>selectStudy(state.effect+1));
$('art-button').addEventListener('click',()=>setIsolated(!state.isolated));
$('reference-line-button').addEventListener('click',()=>setReferenceLine(!state.referenceLine));
$('sequence-preview').addEventListener('click',()=>previewSequenceAt());
$('edit-guides-button').addEventListener('click',()=>{
  if(editingGuides){guideEditor.close();return;}
  guideEditor.open('lamp-end');resumeScrollLamp();
  window.scrollTo({top:0,behavior:'instant'});scheduleGuideUpdate(false,true);
});
$('scroll-effects-button').addEventListener('click',()=>changeViewSetting('scrollEffects',!state.scrollEffects));
$('scroll-page-button').addEventListener('click',()=>changeViewSetting('scrollWithPage',!state.scrollWithPage));
$('tune-button').addEventListener('click',()=>{
  const open=$('tune-button').getAttribute('aria-expanded')!=='true';
  $('tune-button').setAttribute('aria-expanded',String(open));
  $('tuning-panel').hidden=!open;
});
$('tour-button').addEventListener('click',()=>{
  state.touring=!state.touring;tourElapsed=0;
  if(state.touring){setPaused(false);selectStudy(1,{fromTour:true});setFocus(true);toast('A slow tour: each study plays for 12 seconds.');}
  syncControls();
});
$('hero-study-button').addEventListener('click',()=>$('studies').scrollIntoView({behavior:reducedMotion.matches?'instant':'smooth'}));
document.querySelector('.hero-actions .primary-button').addEventListener('click',event=>{
  if(state.focus){event.preventDefault();setFocus(false);$('studies').scrollIntoView({behavior:reducedMotion.matches?'instant':'smooth'});}
});
const dialog=$('about-dialog');
$('help-button').addEventListener('click',()=>dialog.showModal());
$('close-dialog').addEventListener('click',()=>dialog.close());
$('start-exploring').addEventListener('click',()=>{dialog.close();$('studies').scrollIntoView({behavior:reducedMotion.matches?'instant':'smooth'});});
dialog.addEventListener('click',event=>{const box=dialog.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)dialog.close();});
$('export-button').addEventListener('click',()=>{
  const study=studies[state.effect-1];
  const setup={project:'Genie hero study',version:1,effect:study.id,name:study.name,description:study.detail,layers:6,steps:stepLabels,depth:state.depth/100,separated:state.separated,lampFaded:state.lampFaded,density:state.density/100,speed:state.speed/100,characterSpeed:state.characterSpeed/100,presence:state.brightness/100,colors:palette,artwork:'Original supplied lamp image',reducedMotion:'Background starts paused; scroll stages follow direct input without easing or lamp scaling'};
  setup.isolated=state.isolated;
  setup.lampFadeMinimumMs=LAMP_FADE_DURATION_MS;
  setup.lampMaximumOpacity=parseFloat(getComputedStyle(artworkWrap).getPropertyValue('--lamp-full-opacity'));
  setup.scrollSequence={enabled:state.scrollEffects,scrollWithPage:state.scrollWithPage,...Object.fromEntries(sequenceKeys.map(key=>[key,state[key]])),spanSettings:scrollSequence?.spanSettings,markerPositions:scrollSequence?.markerPositions,referenceOffset:state.referenceOffset,moveFollowing:state.moveFollowing,lampStart:scrollSequence?.lampStart,lampEnd:state.lampEnd,lampMode:'Automatic inside the lamp area',revealFeather:REVEAL_FEATHER,guides:state.referenceLine,peaks:scrollSequence?.words.map(({id,peak,returnOpacity,reveal,persistent})=>({id,peak,returnOpacity,reveal,persistent:!!persistent})),lampTarget:'Existing Fade lamp button level',upwardReturn:{durationMs:state.reappearanceMs,appliesTo:'Reappearing only',shortPhases:'Partial visibility follows the latest scroll target without replaying skipped phases'},oneTimeLifetime:'Current page load; reset with Replay one-time animations'};
  const url=URL.createObjectURL(new Blob([JSON.stringify(setup,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download=`genie-${study.name.toLowerCase().replaceAll(' ','-')}.json`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  toast('Your study settings have been saved.');
});
document.addEventListener('keydown',event=>{
  if(document.querySelector('dialog[open]')||!$('site-menu-panel').hidden)return;
  const target=event.target;
  if(target instanceof HTMLInputElement||target instanceof HTMLTextAreaElement||target instanceof HTMLSelectElement||target?.closest('#guide-editor')||target?.isContentEditable)return;
  if(event.key==='Escape'&&state.focus){event.preventDefault();setFocus(false);return;}
  if(event.key==='ArrowRight'||event.key==='ArrowLeft'){
    event.preventDefault();selectStudy(state.effect+(event.key==='ArrowRight'?1:-1));
    if(target?.getAttribute('role')==='tab')tabButtons[state.effect-1].focus({preventScroll:true});
  } else if(event.code==='Space'&&target.tagName!=='BUTTON'&&target.tagName!=='A'){
    event.preventDefault();setPaused(!state.paused);
  } else if((event.key==='Home'||event.key==='End')&&target?.getAttribute('role')==='tab'){
    event.preventDefault();selectStudy(event.key==='Home'?1:12);tabButtons[state.effect-1].focus({preventScroll:true});
  }
});
hero.addEventListener('pointermove',event=>{
  if(!finePointer.matches||state.paused||editingGuides)return;
  const box=hero.getBoundingClientRect();
  pointerTarget={x:(event.clientX-box.left)/box.width*2-1,y:(event.clientY-box.top)/box.height*2-1};
});
hero.addEventListener('pointerleave',()=>{pointerTarget={x:0,y:0};});
reducedMotion.addEventListener('change',event=>{if(event.matches)setPaused(true);configureScrollAnimation();});
document.addEventListener('visibilitychange',()=>{previous=0;dirty=true;scheduleGuideUpdate(false,true);});
window.addEventListener('scroll',()=>{
  if(previewingSequence&&Math.abs(window.scrollY-previewScrollPosition)>.5)previewingSequence=false;
  if(window.scrollY!==lastLampScrollY){
    // Native scrolling can begin immediately after pointerdown/pointercancel.
    // Do not interrupt the touch timeline; completed one-time progress has been
    // recorded by the time lampRevealRunning becomes false in the presenter.
    if(state.scrollEffects&&lampRevealEngaged&&!lampRevealRunning)cancelLampReveal();
    lastLampScrollY=window.scrollY;
    if(lampOverride!==null){
      const appearance=getComputedStyle(artworkWrap);
      const fadedOpacity=parseFloat(appearance.getPropertyValue('--lamp-faded-opacity'));
      const fullOpacity=parseFloat(appearance.getPropertyValue('--lamp-full-opacity'));
      pendingLampSeed=Math.max(0,Math.min(1,(fullOpacity-parseFloat(appearance.opacity))/(fullOpacity-fadedOpacity)));
      artworkWrap.style.setProperty('--lamp-scroll',pendingLampSeed);
      resumeScrollLamp();
    }
  }
  if(state.isolated||state.scrollEffects)scheduleGuideUpdate();
},{passive:true});
window.addEventListener('resize',()=>scheduleGuideUpdate(true));

function resize(){
  const box=field.getBoundingClientRect();
  width=box.width;height=box.height;
  // Keep layout/optics in viewport coordinates. Each physical drawing surface
  // extends a quarter-screen on both sides, without stretching the characters.
  const geometry=fieldGeometry(width,height,LAYERS);
  horizontalPadding=geometry.horizontalPadding;
  canvasWidth=geometry.canvasWidth;
  fieldBounds=geometry.bounds;
  // The 50% wider surface gets a proportional budget, preserving the former
  // pixel density while keeping each of the six high-DPI planes bounded.
  ratio=Math.min(window.devicePixelRatio||1,3,Math.sqrt(6000000/(canvasWidth*height)));
  for(const {canvas,ctx} of canvases){
    canvas.width=Math.round(canvasWidth*ratio);canvas.height=Math.round(height*ratio);
    canvas.style.width=`${canvasWidth}px`;canvas.style.height=`${height}px`;
    canvas.style.left=`${-horizontalPadding}px`;canvas.style.right='auto';
    ctx.textBaseline='alphabetic';
  }
  $('render-note').textContent=`6 layers · Fine typography`;
  scheduleGuideUpdate(true);
  dirty=true;
}
const observer=new ResizeObserver(resize);observer.observe(field);
function resizeFrames(){
  const box=hero.getBoundingClientRect();
  frameWidth=box.width;frameHeight=box.height;
  frameRatio=Math.min(window.devicePixelRatio||1,3,Math.sqrt(6000000/(frameWidth*1.5*frameHeight)));
  frameCanvas.width=Math.round(frameWidth*frameRatio);
  frameCanvas.height=Math.round(frameHeight*frameRatio);
  dirty=true;
}
const frameObserver=new ResizeObserver(resizeFrames);frameObserver.observe(hero);
const copyObserver=new ResizeObserver(()=>scheduleGuideUpdate(true));
copyObserver.observe(hero);
copyObserver.observe(heroCopy);
copyObserver.observe($('hero-eyebrow'));
copyObserver.observe($('hero-title'));
const hash=seed=>{const x=Math.sin(seed*127.1+311.7)*43758.5453123;return x-Math.floor(x);};

function renderLayer(index){
  const {ctx}=canvases[index];
  if(!ctx)return;
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,canvasWidth,height);
  ctx.translate(horizontalPadding,0);
  const d=depthNow,indexDepth=index*d;
  const transform=layerTransform(width,height,indexDepth,separationNow,pointer);
  ctx.transform(transform.a,transform.b,transform.c,transform.d,transform.e,transform.f);
  const layerOpacity=weights[index]*(state.brightness/100)*2.3*fade;
  let currentFont='',currentColor='';
  const text=(str,x,y,alpha=1,colorIndex=0,size=9)=>{
    if(!str||alpha<.004)return;
    const screenX=transform.a*x+transform.c*y+transform.e;
    const screenY=transform.b*x+transform.d*y+transform.f;
    const margin=str.length*size+size;
    if(screenX+margin < -horizontalPadding || screenX-margin > width+horizontalPadding || screenY+margin < 0 || screenY-margin > height)return;
    const font=`${size}px "Genie Mono", monospace`;
    if(currentFont!==font){ctx.font=font;currentFont=font;}
    const color=palette[((colorIndex%3)+3)%3];
    if(currentColor!==color){ctx.fillStyle=color;currentColor=color;}
    ctx.globalAlpha=Math.min(1,Math.max(0,alpha*layerOpacity));
    ctx.fillText(str,x,y);
  };
  const line=(x1,y1,x2,y2,alpha=1,colorIndex=0)=>{
    if(alpha<.003)return;
    ctx.globalAlpha=Math.min(1,Math.max(0,alpha*layerOpacity));
    ctx.strokeStyle=palette[((colorIndex%3)+3)%3];ctx.lineWidth=.65;
    ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
  };
  studies[state.effect-1].render(ctx,{w:width,h:height,bounds:fieldBounds,t:time,characterTime,lifecycleTime,layer:index,layerCount:LAYERS,depth:d,density:state.density/100,pointer,intensity:state.brightness/100,hash,text,line});
}
let lastDraw=0;
function animate(now){
  frameId=requestAnimationFrame(animate);
  if(document.hidden){previous=0;return;}
  const dt=previous?Math.min((now-previous)/1000,.06):0;previous=now;
  const moving=!state.paused;
  if(moving){
    time+=dt*state.speed/100;
    characterTime+=dt*state.characterSpeed/100;
    lifecycleTime+=dt;
    const ease=1-Math.exp(-dt*5);
    depthNow+=(state.depth/100-depthNow)*ease;
    separationNow+=((state.separated?1:0)-separationNow)*ease;
    pointer.x+=(pointerTarget.x-pointer.x)*(1-Math.exp(-dt*3));
    pointer.y+=(pointerTarget.y-pointer.y)*(1-Math.exp(-dt*3));
    fade=Math.min(1,fade+dt*2.1);
    if(state.touring){tourElapsed+=dt;if(tourElapsed>=12)selectStudy(state.effect%12+1,{fromTour:true});}
  } else if(dirty){
    depthNow=state.depth/100;separationNow=state.separated?1:0;fade=1;
  }
  // Fine, slow motion needs only 40 frames/s; the pointer itself remains eased.
  if((moving&&now-lastDraw>24)||dirty){
    for(let index=LAYERS-1;index>=0;index--)renderLayer(index);
    if(frameContext&&frameWidth&&frameHeight)drawLayerFrames(frameContext,{
      width:frameWidth,height:frameHeight,pixelRatio:frameRatio,layerCount:LAYERS,
      depth:depthNow,separation:separationNow,pointer,brightness:state.brightness/100,
      fade,weights,palette,labels:stepLabels
    });
    lastDraw=now;dirty=false;
  }
}
scrollSequence=buildScrollSequence(sequenceSettings());
syncSequenceRanges();
guideHistory=createGuideHistory(captureGuideSettings(),saved.guideHistory);
guideEditor=createGuideEditor({
  referenceLine:isolationGuide,markerLayer:sequenceMarkers,panel:$('guide-editor'),
  getModel:()=>({sequence:scrollSequence,referenceTop:guideAnchorY,referenceOffset:state.referenceOffset,viewportHeight:window.innerHeight,moveFollowing:state.moveFollowing,canUndo:guideHistory.canUndo,canRedo:guideHistory.canRedo}),
  onMove:moveGuide,
  onEnabledChange:(id,value)=>{
    const spans=structuredClone(scrollSequence.spanSettings);
    if(spans[id]){spans[id].enabled=value;adoptGuideSpans(spans);}
  },
  onOneTimeChange:(id,value)=>{
    const spans=structuredClone(scrollSequence.spanSettings);
    if(spans[id]){spans[id].oneTime=value;adoptGuideSpans(spans);}
  },
  onCommit:commitGuideChange,
  onUndo:undoGuides,onRedo:redoGuides,onReset:resetGuides,
  onModeChange:value=>{state.moveFollowing=value;},
  onEditingChange:active=>{
    editingGuides=active;
    if(active)cancelLampReveal();
    document.body.classList.toggle('is-editing-guides',active);
    $('edit-guides-button').setAttribute('aria-pressed',String(active));
    $('edit-guides-button').textContent=active?'Close guide editor':'Edit guides';
    if(active)setReferenceLine(true);
    else previewingSequence=false;
    scheduleGuideUpdate(false,true);
  },
  onPreview:(id,part)=>{
    const area=scrollSequence.spans.find(item=>item.id===id);
    previewSequenceAt(area?area[part==='start'?'start':'end']:0);
  }
});
resumeScrollLamp();
syncLampControl(0);syncViewControls();syncControls();selectStudy(state.effect,{announce:false});setReferenceLine(state.referenceLine);configureScrollAnimation();resize();
document.fonts.ready.then(()=>{dirty=true;scheduleGuideUpdate(true);});
frameId=requestAnimationFrame(animate);

// Read-only state is useful to an integrator inspecting this self-contained study.
window.lumenStudy=Object.freeze({
  get state(){return {...state,time,viewportWidth:width,canvasWidth,canvasHeight:height,horizontalPadding,pixelRatio:ratio};},
  studies:studies.map(({render,...metadata})=>metadata)
});
