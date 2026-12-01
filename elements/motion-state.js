/* Pure motion rules shared by the page and local regression checks. */
((root,factory)=>{
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PortfolioMotion=api;
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  const clamp=value=>Math.max(0,Math.min(1,value));
  // Fast cursor response, slower weightless return; independent of refresh rate.
  const tiltBlend=(seconds,tracking)=>1-Math.exp(-Math.max(0,Math.min(.05,seconds))/(tracking?.12:.65));
  const chainProgress=(start,now,index,count)=>start===null?0:clamp((now-start-index*Math.min(180,800/Math.max(1,count-1)))/1000);
  // Scroll destinations are rounded to CSS pixels; that rounding is not a departure.
  const sceneExit=(local,read,travel)=>clamp((local-read-1)/(travel*.36));
  function pointerTilt(bounds,x,y) {
    if(!bounds||bounds.width<8||bounds.height<8||![x,y,bounds.left,bounds.top,bounds.width,bounds.height].every(Number.isFinite))return {x:0,y:0};
    return {x:Math.max(-.5,Math.min(.5,(x-bounds.left)/bounds.width-.5)),y:Math.max(-.5,Math.min(.5,(y-bounds.top)/bounds.height-.5))};
  }
  function cardContainsPointer(bounds,pointer,visible) {
    return Boolean(visible&&pointer&&bounds&&bounds.width>=24&&bounds.height>=24&&
      [pointer.x,pointer.y,bounds.left,bounds.top,bounds.width,bounds.height].every(Number.isFinite)&&
      pointer.x>=bounds.left&&pointer.x<=bounds.left+bounds.width&&pointer.y>=bounds.top&&pointer.y<=bounds.top+bounds.height);
  }
  function cardTilt(bounds,pointer,visible) {
    if(!cardContainsPointer(bounds,pointer,visible))return {x:0,y:0};
    return pointerTilt(bounds,pointer.x,pointer.y);
  }
  function ribbon(state,{local,read,approach,now,settled,direction}) {
    if(local<0) {
      state.started=null;
      state.amount=direction<0?clamp(1+local/(approach*.65)):0;
    } else if(local>read+2||direction<0) {
      state.started=null;state.amount=1;
    } else if(settled) {
      if(state.started===null&&state.amount<1){state.started=now;state.from=state.amount;}
      if(state.started!==null)state.amount=state.from+(1-state.from)*clamp((now-state.started)/2100);
    }
    return {progress:state.amount,running:settled&&state.started!==null&&state.amount<1};
  }
  return {clamp,tiltBlend,pointerTilt,cardContainsPointer,cardTilt,ribbon,chainProgress,sceneExit};
});
