"use client";
import {useEffect,useState,useCallback} from 'react';
import {useI18n} from '@/contexts/language-context';
import {useAuth} from '@/contexts/auth-provider';
import {Button} from '@/components/ui/button';
import {TaskBadge,TaskDate,TaskForm,TaskSelect,TaskLink,taskFetch,type TaskView,statuses} from '@/components/task-workflow';

export default function TasksPage(){const {t}=useI18n();const {can}=useAuth();const [tasks,setTasks]=useState<TaskView[]>([]);const [status,setStatus]=useState('all');const [open,setOpen]=useState(false);const [error,setError]=useState('');const [loading,setLoading]=useState(true);
const load=useCallback(()=>{setLoading(true);setError('');taskFetch(status==='all'?'':'?status='+status).then(b=>setTasks(b.tasks)).catch(e=>setError(e.message)).finally(()=>setLoading(false));},[status]);useEffect(load,[load]);
return <main className="space-y-5"><div className="flex justify-between"><h1 className="text-2xl font-semibold">{t('tasks.heading')}</h1>{can('createTasks')&&<Button onClick={()=>setOpen(true)}>{t('tasks.add')}</Button>}</div><TaskSelect label={t('tasks.filter')} value={status} onChange={setStatus} items={[{value:'all',label:t('tasks.all')},...statuses.map(v=>({value:v,label:t('tasks.status.'+v)}))]}/>{loading?<p>{t('tasks.loading')}</p>:error?<p role="alert">{t(error)}</p>:tasks.length?<div className="space-y-3">{tasks.map(task=><article className="flex flex-wrap items-center justify-between gap-3 rounded border p-4" key={task.id}><TaskLink task={task}/><TaskBadge status={task.status}/><TaskDate value={task.dueDate}/></article>)}</div>:<p>{t('tasks.empty')}</p>}<TaskForm open={open} onClose={()=>setOpen(false)} onSaved={load}/></main>;}
