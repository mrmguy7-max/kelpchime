// Pure interaction state for the isolated next-release prototype. No Book or game writes.
export function anchorDraft({wide,stamp,initial=[],evaluate,commit}){
  const count=wide?2:1;
  let points=initial.slice(0,count),active=0,finished=false;
  function view(){
    return {count,active,points:points.slice(),finished,
      quote:points.length?evaluate(points):null};
  }
  return {
    view,
    candidate(point){
      if(finished||active>points.length||!Number.isFinite(point?.x)||!Number.isFinite(point?.y))return view();
      points[active]=point;return view();
    },
    step(n){
      if(!finished&&Number.isInteger(n)&&n>=0&&n<count&&n<=points.length)active=n;
      return view();
    },
    clear(){
      if(!finished){points=[];active=0}
      return view();
    },
    cancel(){
      if(!finished){points=initial.slice(0,count);active=0;finished=true}
      return view();
    },
    apply(currentStamp){
      if(finished)return {code:'already-closed'};
      if(stamp!==currentStamp)return {code:'stale'};
      if(points.length!==count)return {code:'incomplete'};
      const quote=evaluate(points);
      if(quote.code!=='legal')return quote;
      if(!commit(quote,currentStamp))return {code:'rejected'};
      finished=true;
      return quote;
    }
  };
}
