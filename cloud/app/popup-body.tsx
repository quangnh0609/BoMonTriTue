'use client';
import {Children,Fragment,isValidElement,type ReactNode} from 'react';

// Keep actions outside the scroll container, including stage fragments in the
// web import wizard. Long content can scroll without moving its footer away.
export function PopupBody({children,busy=false}:{children:ReactNode;busy?:boolean}){
 const content:ReactNode[]=[],actions:ReactNode[]=[];
 function collect(nodes:ReactNode){Children.forEach(nodes,node=>{if(isValidElement<{children?:ReactNode;className?:string}>(node)&&node.type===Fragment)collect(node.props.children);else if(isValidElement<{className?:string}>(node)&&node.props.className==='dialog-footer')actions.push(node);else content.push(node);});}
 collect(children);
 return <div className="dialog-body popup-body" inert={busy}><div className="popup-fields">{content}</div>{actions}</div>;
}
