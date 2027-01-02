/** A chapter is complete only when its own edition has nonblank prose. */
export function editionBodyComplete(id:string,complete:boolean,viLength:number,enLength:number){
 return complete && (id.startsWith('en_book')?enLength:viLength)>0;
}
