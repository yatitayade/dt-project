// Minimal client-side prototype logic for StudyShare
(() => {
  const STORAGE_KEY = 'studyshare_notes_v1'

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2,8) }

  // Load / Save
  function loadNotes(){
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') }
    catch(e){ return [] }
  }
  function saveNotes(notes){ localStorage.setItem(STORAGE_KEY, JSON.stringify(notes)) }

  // DOM
  const uploadForm = document.getElementById('uploadForm')
  const notesGrid = document.getElementById('notesGrid')
  const searchInput = document.getElementById('searchInput')
  const filterSubject = document.getElementById('filterSubject')
  const sortBy = document.getElementById('sortBy')
  const showLibrary = document.getElementById('showLibrary')
  const showAll = document.getElementById('showAll')
  const noteModal = document.getElementById('noteModal')
  const modalTitle = document.getElementById('modalTitle')
  const modalBody = document.getElementById('modalBody')

  let notes = loadNotes()
  let libraryOnly = false

  // Helpers
  function formatTags(tags){ return tags.map(t=>`<span class="text-xs bg-slate-100 px-2 py-1 rounded">${t.trim()}</span>`).join(' ') }
  function avgRating(n){ return n.ratingCount? (n.ratingSum / n.ratingCount).toFixed(1) : '—' }

  function renderSubjects(){
    const subjects = Array.from(new Set(notes.map(n=>n.subject).filter(Boolean)))
    filterSubject.innerHTML = `<option value="">All Subjects</option>` + subjects.map(s=>`<option value="${s}">${s}</option>`).join('')
  }

  function renderNotes(){
    const q = searchInput?.value?.toLowerCase?.() || ''
    let out = notes.slice()
    if(filterSubject && filterSubject.value) out = out.filter(n=>n.subject===filterSubject.value)
    if(libraryOnly) out = out.filter(n=>n.saved)
    if(q) out = out.filter(n=> (n.title||'').toLowerCase().includes(q) || (n.subject||'').toLowerCase().includes(q) || (n.tags||[]).join(' ').toLowerCase().includes(q))
    if(sortBy && sortBy.value === 'rating') out.sort((a,b)=>(b.ratingSum/b.ratingCount||0)-(a.ratingSum/a.ratingCount||0))
    else out.sort((a,b)=>b.createdAt - a.createdAt)

    notesGrid.innerHTML = out.map(n=>`<div class="bg-white p-4 rounded-lg shadow-sm">
        <div class="flex items-start justify-between">
          <div>
            <div class="text-sm font-semibold">${n.title}</div>
            <div class="text-xs text-slate-500">${n.subject || 'No subject'}</div>
          </div>
          <div class="text-xs text-slate-500">${avgRating(n)} ★</div>
        </div>
        <div class="mt-3 text-xs text-slate-600">${n.previewText || ''}</div>
        <div class="mt-3 flex items-center justify-between">
          <div class="flex gap-2">${formatTags(n.tags||[])}</div>
          <div class="flex gap-2">
            <button data-id="${n.id}" class="viewBtn px-3 py-1 border rounded text-sm">View</button>
            <button data-id="${n.id}" class="saveBtn px-3 py-1 ${n.saved? 'bg-yellow-300':'border'} rounded text-sm">${n.saved? 'Saved':'Save'}</button>
            <button data-id="${n.id}" class="shareBtn px-3 py-1 border rounded text-sm">Share</button>
          </div>
        </div>
        <div class="mt-3 flex items-center gap-1">${renderStars(n)}</div>
      </div>`).join('')

    // bind actions
    document.querySelectorAll('.viewBtn').forEach(b=>b.addEventListener('click', ()=>openNoteModal(b.dataset.id)))
    document.querySelectorAll('.saveBtn').forEach(b=>b.addEventListener('click', ()=>toggleSave(b.dataset.id)))
    document.querySelectorAll('.shareBtn').forEach(b=>b.addEventListener('click', ()=>shareNote(b.dataset.id)))
    document.querySelectorAll('.starBtn').forEach(b=>b.addEventListener('click', ()=>rateNote(b.dataset.id, Number(b.dataset.value))))
  }

  function renderStars(n){
    const avg = n.ratingCount? Math.round(n.ratingSum / n.ratingCount) : 0
    let html = ''
    for(let i=1;i<=5;i++) html += `<button class="starBtn" data-id="${n.id}" data-value="${i}" aria-label="Rate ${i}" style="background:none;border:none;">${i<=avg? '★':'☆'}</button>`
    return html
  }

  // Actions
  function toggleSave(id){
    notes = notes.map(n=> n.id===id? {...n, saved: !n.saved} : n)
    saveNotes(notes); renderNotes();
  }

  function shareNote(id){
    const url = new URL(window.location.href)
    url.searchParams.set('note', id)
    navigator.clipboard?.writeText(url.toString()).then(()=>alert('Share link copied to clipboard'))
  }

  function openNoteModal(id){
    const n = notes.find(x=>x.id===id); if(!n) return
    modalTitle.textContent = n.title
    modalBody.innerHTML = `
      <div class="text-sm text-slate-600">Subject: ${n.subject||'—'}</div>
      <div class="mt-3">${n.dataUrl && n.fileType?.startsWith('image')? `<img src="${n.dataUrl}" class="w-full rounded"/>` : ''}</div>
      <div class="mt-3 text-sm text-slate-700">${n.contentText ? escapeHtml(n.contentText).replace(/\n/g,'<br>') : ''}</div>
      <div class="mt-4">
        <h4 class="font-semibold">Reviews</h4>
        <div id="reviews">${(n.reviews||[]).map(r=>`<div class="border p-2 rounded mt-2"><div class="text-xs font-semibold">${r.author||'Anon'} • ${r.rating}★</div><div class="text-sm">${escapeHtml(r.text)}</div></div>`).join('')}</div>
        <div class="mt-3">
          <textarea id="reviewText" class="w-full border px-3 py-2 rounded" placeholder="Write a short review"></textarea>
          <div class="flex justify-end mt-2"><button id="submitReview" class="px-3 py-1 bg-green-600 text-white rounded">Add Review</button></div>
        </div>
      </div>
    `
    noteModal.classList.remove('hidden')
    document.getElementById('submitReview').addEventListener('click', ()=>{
      const text = document.getElementById('reviewText').value.trim(); if(!text) return alert('Write something')
      n.reviews = n.reviews||[]; n.reviews.push({author:'Student', text, rating:Math.round(n.ratingSum/(n.ratingCount||1) || 0)})
      notes = notes.map(x=> x.id===id? n : x); saveNotes(notes); openNoteModal(id); renderNotes();
    })
  }

  function closeModal(){ noteModal.classList.add('hidden'); modalBody.innerHTML=''; modalTitle.textContent=''; }

  function rateNote(id, value){
    notes = notes.map(n=>{
      if(n.id!==id) return n
      n.ratingSum = (n.ratingSum||0) + value
      n.ratingCount = (n.ratingCount||0) + 1
      return n
    })
    saveNotes(notes); renderNotes();
  }

  function escapeHtml(s){ return (s||'').replace(/[&<>"']/g, c=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'":"'"' })[c] || c) }

  // Upload handling
  uploadForm?.addEventListener('submit', (e)=>{
    e.preventDefault()
    const title = document.getElementById('noteTitle').value.trim() || 'Untitled'
    const subject = document.getElementById('noteSubject').value.trim()
    const tags = (document.getElementById('noteTags').value||'').split(',').map(t=>t.trim()).filter(Boolean)
    const fileInput = document.getElementById('noteFile')
    const text = document.getElementById('noteText').value.trim()
    const id = uid()

    const newNote = { id, title, subject, tags, contentText: text || '', createdAt: Date.now(), ratingSum:0, ratingCount:0, reviews:[], saved:false }

    if(fileInput && fileInput.files && fileInput.files[0]){
      const f = fileInput.files[0]
      newNote.fileName = f.name; newNote.fileType = f.type
      const reader = new FileReader()
      reader.onload = (ev)=>{
        if(f.type.startsWith('image') || f.type.startsWith('text')){
          newNote.dataUrl = ev.target.result
          newNote.previewText = newNote.contentText || (f.type.startsWith('text')? (ev.target.result.slice(0,300)) : '')
        } else {
          newNote.previewText = newNote.contentText || (`Uploaded file: ${f.name}`)
        }
        notes.unshift(newNote); saveNotes(notes); renderSubjects(); renderNotes(); uploadForm.reset()
      }
      if(f.type.startsWith('image') || f.type.startsWith('text')) reader.readAsDataURL(f)
      else reader.readAsArrayBuffer(f) && reader.onloadend && reader.onloadend()
    } else {
      newNote.previewText = newNote.contentText.slice(0,300)
      notes.unshift(newNote); saveNotes(notes); renderSubjects(); renderNotes(); uploadForm.reset()
    }
  })

  document.getElementById('clearForm')?.addEventListener('click', ()=> uploadForm.reset())
  searchInput?.addEventListener('input', renderNotes)
  filterSubject?.addEventListener('change', renderNotes)
  sortBy?.addEventListener('change', renderNotes)
  showLibrary?.addEventListener('click', ()=>{ libraryOnly=true; renderNotes() })
  showAll?.addEventListener('click', ()=>{ libraryOnly=false; renderNotes() })
  document.getElementById('closeNoteModal')?.addEventListener('click', closeModal)

  // Auth modal bindings (from landing)
  const openLogin = document.getElementById('openLogin') || document.getElementById('openLoginTop')
  const authModal = document.getElementById('authModal')
  if(openLogin){ openLogin.addEventListener('click', ()=>{ if(authModal) authModal.classList.remove('hidden') }) }
  document.getElementById('closeAuth')?.addEventListener('click', ()=>authModal && authModal.classList.add('hidden'))
  document.getElementById('authForm')?.addEventListener('submit', (e)=>{ e.preventDefault(); alert('Prototype login — integrate Firebase Auth for production'); authModal && authModal.classList.add('hidden') })

  // Init
  renderSubjects(); renderNotes()

  // Open note from query string
  const params = new URLSearchParams(window.location.search)
  if(params.get('note')) setTimeout(()=>openNoteModal(params.get('note')), 600)

  // Expose for debugging
  window.__studyshare = { loadNotes, saveNotes }

})()
