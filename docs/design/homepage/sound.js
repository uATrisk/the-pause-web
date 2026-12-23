// Original soundscapes. No audio requests or startup playback.
const nature = (() => {
  let context, noise, source, active=false, scene=0;
  const vary=(a,b)=> a+Math.random()*(b-a);
  function init(){
    context=new (window.AudioContext || window.webkitAudioContext)();
    const sr=context.sampleRate;
    noise=context.createBuffer(2,sr*7,sr);
    for(let i=0;i<2;i++){
      const channel=noise.getChannelData(i);
      for(let j=0;j<channel.length;j++)channel[j]=Math.random()*2-1;
    }
  }
  function landscape(place){
    const c=context, start=c.currentTime, track=c.createGain(), nodes=[];
    track.connect(c.destination);
    track.gain.setValueAtTime(0,start);
    track.gain.linearRampToValueAtTime(.52,start+1.35);
    function layer(frequency,volume,period,depth){
      const src=c.createBufferSource(), filter=c.createBiquadFilter(), amp=c.createGain();
      src.buffer=noise;
      src.loop=true;
      filter.type='bandpass';
      filter.frequency.value=frequency;
      filter.Q.value=.68;
      amp.gain.value=volume;
      src.connect(filter).connect(amp).connect(track);
      const lfo=c.createOscillator(), intensity=c.createGain();
      lfo.frequency.value=1/period;
      intensity.gain.value=depth*volume;
      lfo.connect(intensity).connect(amp.gain);
      lfo.start();
      src.start(0,vary(0,6));
      nodes.push(src,lfo);
    }
    // Quiet wind, rolling shore and deeper forest, each with separate swells.
    if(place===0){layer(230,.58,12,.35);layer(1250,.17,5,.23);layer(3800,.032,9,.56)}
    if(place===1){layer(180,.85,7.8,.6);layer(640,.48,7.8,.87);layer(3300,.106,7.8,.96);layer(2100,.066,4.2,.7)}
    if(place===2){layer(115,.85,14,.45);layer(450,.37,8,.29);layer(2400,.065,4,.29)}
    let nextSong;
    function sing(){
      const n=place===0?3:2;
      const base=place===0?vary(2200,3100):vary(1250,1900);
      const pan=vary(-.72,.72);
      for(let i=0;i<n;i++){
        const bird=c.createOscillator(), env=c.createGain();
        const t=c.currentTime+i*.17,duration=vary(.09,.16);
        const hz=base*vary(.88,1.1);
        bird.frequency.setValueAtTime(hz,t);
        bird.frequency.exponentialRampToValueAtTime(hz*vary(1.16,1.38),t+duration*.4);
        bird.frequency.exponentialRampToValueAtTime(hz*.93,t+duration);
        env.gain.setValueAtTime(0,t);
        env.gain.linearRampToValueAtTime(vary(.007,.016),t+.024);
        env.gain.exponentialRampToValueAtTime(.0001,t+duration);
        if(c.createStereoPanner){const panner=c.createStereoPanner();panner.pan.value=pan;bird.connect(env).connect(panner).connect(track)}
        else bird.connect(env).connect(track);
        bird.start(t);
        bird.stop(t+duration+.01);
      }
      nextSong=setTimeout(sing,vary(7000,16000));
    }
    if(place!==1)nextSong=setTimeout(sing,1700);
    return ()=>{
      clearTimeout(nextSong);
      const t=c.currentTime;
      const level=track.gain.value;
      track.gain.cancelScheduledValues(t);
      track.gain.setValueAtTime(level,t);
      track.gain.linearRampToValueAtTime(0,t+.45);
      nodes.forEach(n=>n.stop(t+.55));
      setTimeout(()=>track.disconnect(),680);
    };
  }
  function sync(){
    source?.();
    source=null;
    if(active)source=landscape(scene);
  }
  return {
    async toggle(){
      if(!context)init();
      if(context.state==='suspended')await context.resume();
      active=!active;
      sync();
      return active;
    },
    change(n){scene=n;sync()},
    silence(){active=false;sync()}
  };
})();
