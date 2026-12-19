import {guardOrigin} from './_guard.js';
// نقطة التشخيص العامة أُغلقت: كانت تطلق طلب Gemini حقيقيًا عند كل زيارة وتستهلك الحصة.
// صحة الخادم تُعرف من /api/health دون أي استهلاك.
export default function handler(req,res){
  if(!guardOrigin(req,res,'GET,OPTIONS')) return;
  return res.status(410).json({ok:false,code:'DIAGNOSTICS_CLOSED',message:'أُغلق التشخيص العام حمايةً لحصة الذكاء الاصطناعي.'});
}
