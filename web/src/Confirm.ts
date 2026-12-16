export function confirmar(message:string):Promise<boolean>{
 return new Promise(resolve=>{
 const dialog=document.createElement('dialog');dialog.className='confirm-dialog';dialog.setAttribute('aria-label','Confirmar ação');
 const title=document.createElement('h2');title.textContent='Tem certeza?';
 const text=document.createElement('p');text.textContent=message;
 const form=document.createElement('form');form.method='dialog';
 const cancel=document.createElement('button');cancel.value='cancel';cancel.textContent='Cancelar';cancel.autofocus=true;
 const ok=document.createElement('button');ok.value='ok';ok.textContent='Confirmar';ok.className='primary';
 form.append(cancel,ok);dialog.append(title,text,form);document.body.append(dialog);
 dialog.addEventListener('close',()=>{const result=dialog.returnValue==='ok';dialog.remove();resolve(result)},{once:true});dialog.showModal();cancel.focus();
 });
}
