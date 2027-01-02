import { useEffect, useState } from 'react'
import { Plus, Trash2, Pencil, Check, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../hooks/useToast'
import Card from '../ui/Card'
import Button from '../ui/Button'
import Input from '../ui/Input'
import Select from '../ui/Select'
import Spinner from '../ui/Spinner'
import { OPS_CHECKLIST_GROUPS, OPS_CHECKLIST_GROUP_LABELS } from '../../lib/constants'

const GROUP_OPTIONS = OPS_CHECKLIST_GROUPS.map((value) => ({ value, label: OPS_CHECKLIST_GROUP_LABELS[value] }))

export default function OpsChecklistItemsSettings() {
  const { showToast } = useToast()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [newLabel, setNewLabel] = useState('')
  const [newGroup, setNewGroup] = useState(OPS_CHECKLIST_GROUPS[0])
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [editLabel, setEditLabel] = useState('')
  const [editHighlighted, setEditHighlighted] = useState(false)
  const [editColorCoded, setEditColorCoded] = useState(false)

  const load = async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('ops_checklist_template_items')
      .select('*')
      .order('group_key')
      .order('sort_order')

    if (error) {
      showToast(error.message, 'error')
    } else {
      setItems(data ?? [])
    }
    setLoading(false)
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleAdd = async () => {
    const label = newLabel.trim()
    if (!label) return

    setAdding(true)
    const groupCount = items.filter((i) => i.group_key === newGroup).length
    const { error } = await supabase
      .from('ops_checklist_template_items')
      .insert({ group_key: newGroup, label, sort_order: groupCount + 1 })
    setAdding(false)

    if (error) {
      showToast(error.message, 'error')
      return
    }

    setNewLabel('')
    load()
  }

  const startEdit = (item) => {
    setEditingId(item.id)
    setEditLabel(item.label)
    setEditHighlighted(item.is_highlighted)
    setEditColorCoded(item.is_color_coded)
  }

  const handleSaveEdit = async (item) => {
    const label = editLabel.trim()
    if (!label) return

    const { error } = await supabase
      .from('ops_checklist_template_items')
      .update({ label, is_highlighted: editHighlighted, is_color_coded: editColorCoded })
      .eq('id', item.id)

    if (error) {
      showToast(error.message, 'error')
      return
    }

    setEditingId(null)
    load()
  }

  const handleDelete = async (item) => {
    if (!window.confirm(`Remove "${item.label}" from the master list? Events that already have a checklist keep it.`)) {
      return
    }

    const { error } = await supabase.from('ops_checklist_template_items').delete().eq('id', item.id)
    if (error) {
      showToast(error.message, 'error')
      return
    }
    setItems((prev) => prev.filter((i) => i.id !== item.id))
  }

  const grouped = OPS_CHECKLIST_GROUPS.map((group) => ({
    group,
    items: items.filter((item) => item.group_key === group),
  }))

  return (
    <Card title="Ops Checklist Items">
      <p className="text-xs text-text-muted mb-4">
        Master item list for the Operations Team Checklist (booking detail → Ops Checklist tab). Changes here only
        affect checklists created after the change — events that already have a checklist keep what they started
        with.
      </p>

      {loading ? (
        <div className="flex justify-center py-6">
          <Spinner className="w-6 h-6" />
        </div>
      ) : (
        <div className="space-y-5">
          {grouped.map(({ group, items: groupItems }) => (
            <div key={group}>
              <p className="text-xs font-semibold uppercase tracking-wide text-text-muted mb-1">
                {OPS_CHECKLIST_GROUP_LABELS[group]}
              </p>
              {groupItems.length === 0 ? (
                <p className="text-sm text-text-muted">No items yet.</p>
              ) : (
                <ul className="divide-y divide-gold/10">
                  {groupItems.map((item) => (
                    <li key={item.id} className="py-2">
                      {editingId === item.id ? (
                        <div className="flex items-center gap-2">
                          <Input value={editLabel} onChange={(e) => setEditLabel(e.target.value)} className="flex-1" />
                          <label className="flex items-center gap-1.5 text-xs text-text-muted whitespace-nowrap">
                            <input
                              type="checkbox"
                              className="rounded border-gold/40 text-wine focus:ring-2 focus:ring-wine/30"
                              checked={editHighlighted}
                              onChange={(e) => setEditHighlighted(e.target.checked)}
                            />
                            Highlight
                          </label>
                          <label className="flex items-center gap-1.5 text-xs text-text-muted whitespace-nowrap">
                            <input
                              type="checkbox"
                              className="rounded border-gold/40 text-wine focus:ring-2 focus:ring-wine/30"
                              checked={editColorCoded}
                              onChange={(e) => setEditColorCoded(e.target.checked)}
                            />
                            Color-coded
                          </label>
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(item)}
                            className="text-success hover:bg-success/10 rounded p-1"
                            aria-label="Save"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="text-text-muted hover:bg-cream rounded p-1"
                            aria-label="Cancel"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-sm text-text-dark ${item.is_highlighted ? 'font-bold' : ''}`}>
                            {item.label}
                            {item.is_color_coded ? '*' : ''}
                          </span>
                          <span className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEdit(item)}
                              className="text-text-muted hover:text-wine transition-colors p-1"
                              aria-label={`Edit ${item.label}`}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(item)}
                              className="text-text-muted hover:text-danger transition-colors p-1"
                              aria-label={`Delete ${item.label}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </span>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}

          <div className="flex gap-2 pt-3 border-t border-gold/10">
            <Select options={GROUP_OPTIONS} value={newGroup} onChange={(e) => setNewGroup(e.target.value)} />
            <Input
              placeholder="New item"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
              className="flex-1"
            />
            <Button size="sm" onClick={handleAdd} disabled={adding || !newLabel.trim()}>
              <Plus className="w-4 h-4" />
              Add
            </Button>
          </div>
        </div>
      )}
    </Card>
  )
}
