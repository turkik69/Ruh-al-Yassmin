import {guardOrigin} from './_guard.js';
export default function handler(req,res){
  if(!guardOrigin(req,res,'GET,OPTIONS')) return;
  return res.status(200).json({
    ok:true,
    service:'Ruh Al Yassmin Backend',
    version:'2.0-gemini',
    provider:'gemini',
    aiConfigured:Boolean(process.env.GEMINI_API_KEY),
    time:new Date().toISOString()
  });
}