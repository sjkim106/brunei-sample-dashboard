'use strict';
let availableSourceDocuments=new Set();
async function loadDocumentAvailability(){
 try{
  const response=await fetch('runtime-config.json',{cache:'no-store'});
  if(!response.ok)return;
  const config=await response.json();availableSourceDocuments=new Set(config.documents||[]);
 }catch{}
}
