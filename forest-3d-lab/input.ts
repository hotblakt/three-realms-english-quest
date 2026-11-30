export function desktopAndTouch() {
  const controller=new AbortController();
  const listener={signal:controller.signal};
  const held=new Set<string>();
  const pressed=new Set<'attack'|'dash'>();
  const stick=document.querySelector<HTMLElement>('#joystick')!;
  const handle=document.querySelector<HTMLElement>('#handle')!;
  let pointer:number|undefined, x=0,z=0;
  const point=(event:PointerEvent)=>{
    const r=stick.getBoundingClientRect();
    x=(event.clientX-r.left-r.width/2)/(r.width*.4);
    z=(event.clientY-r.top-r.height/2)/(r.height*.4);
    const length=Math.max(1,Math.hypot(x,z));x/=length;z/=length;
    handle.style.transform=`translate(${x*23}px,${z*23}px)`;
  };
  const resetStick=()=>{pointer=undefined;x=z=0;handle.style.transform='';};
  const reset=()=>{held.clear();pressed.clear();resetStick();};
  stick.addEventListener('pointerdown',e=>{
    if(pointer!==undefined)return;
    pointer=e.pointerId;stick.setPointerCapture(e.pointerId);point(e);
  },listener);
  stick.addEventListener('pointermove',e=>{if(pointer===e.pointerId)point(e);},listener);
  for(const event of ['pointerup','pointercancel','lostpointercapture'] as const)
    stick.addEventListener(event,e=>{if(pointer===e.pointerId)resetStick();},listener);
  const keys=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD','Space','KeyJ'];
  window.addEventListener('keydown',e=>{
    if(!keys.includes(e.code)||e.target instanceof HTMLSelectElement||e.target instanceof HTMLButtonElement||e.target instanceof HTMLInputElement) return;
    e.preventDefault();held.add(e.code);
    if(!e.repeat&&e.code==='Space')pressed.add('dash');
    if(!e.repeat&&e.code==='KeyJ')pressed.add('attack');
  },listener);
  window.addEventListener('keyup',e=>held.delete(e.code),listener);
  window.addEventListener('blur',reset,listener);
  for(const [id,value] of [['sword','attack'],['dash','dash']] as const){
    const button=document.querySelector<HTMLButtonElement>('#'+id)!;
    button.addEventListener('pointerdown',e=>{e.preventDefault();pressed.add(value);},listener);
    button.addEventListener('click',e=>{if(e.detail===0)pressed.add(value);},listener);
  }
  return {
    read(){
      const dx=Number(held.has('ArrowRight')||held.has('KeyD'))-Number(held.has('ArrowLeft')||held.has('KeyA'))+x,
        dz=Number(held.has('ArrowDown')||held.has('KeyS'))-Number(held.has('ArrowUp')||held.has('KeyW'))+z;
      const length=Math.max(1,Math.hypot(dx,dz));
      const actions={x:dx/length,z:dz/length,attack:pressed.has('attack'),dash:pressed.has('dash')};
      pressed.clear();
      return actions;
    },reset,destroy:()=>controller.abort(),
  };
}
