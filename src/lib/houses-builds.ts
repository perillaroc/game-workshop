export type BuildCard = {
  id:string; title:string; url:string; condition:string; goal:string;
  signature:string; plan:string; cost:string;
};
export type BodyKey = 'quick' | 'train' | 'skills' | 'arts' | 'kit' | 'example' | 'reference';
export type Build = BuildCard & {
  projects?:Record<string,string>;
  reason:string; map:string[]; line:number;
  body: Record<BodyKey,{label:string; text:string}[]> & {sources:{label:string;href:string}[]};
};
export interface Builds {intro:string; pick:string; routes:Build[]}
