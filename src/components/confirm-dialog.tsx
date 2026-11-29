"use client";
import {useState} from 'react';
import {useI18n} from '@/contexts/language-context';
import {Button} from '@/components/ui/button';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';

// Confirmation for destructive or irreversible actions (UIUX: confirm only destructive actions).
export function ConfirmDialog({open,title,body,confirmLabel,onConfirm,onClose}:{open:boolean;title:string;body:string;confirmLabel:string;onConfirm:()=>Promise<void>|void;onClose:()=>void}){
 const {t}=useI18n();const [busy,setBusy]=useState(false);
 return <Dialog open={open} onOpenChange={v=>!v&&!busy&&onClose()}><DialogContent className="max-w-[calc(100%-2rem)] sm:max-w-md"><DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{body}</DialogDescription></DialogHeader><div className="flex flex-wrap gap-2"><Button variant="destructive" disabled={busy} onClick={async()=>{setBusy(true);try{await onConfirm();onClose();}finally{setBusy(false);}}}>{confirmLabel}</Button><Button variant="outline" disabled={busy} onClick={onClose}>{t('common.cancel')}</Button></div></DialogContent></Dialog>;
}
