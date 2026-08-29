import { useState, useEffect } from 'react'
import { Plus, Search, X } from 'lucide-react'
import AmbulanceTable from '../components/AmbulanceTable'
import AmbulanceForm from '../components/AmbulanceForm'
import { supabase } from '../lib/supabase'
import bcrypt from 'bcryptjs'

const Ambulances = ({ hospital }) => {
  const [ambulances, setAmbulances] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingAmbulance, setEditingAmbulance] = useState(null)
  const [formLoading, setFormLoading] = useState(false)

  useEffect(() => {
    if (!hospital?.id) return

    const fetchAmbulances = async () => {
      try {
        const { data, error } = await supabase
          .from('ambulance')
          .select('*')
          .eq('hospital_id', hospital.id)
          .order('created_at', { ascending: false })

        if (error) throw error
        setAmbulances(data || [])
      } catch (err) {
        console.error('Error fetching ambulances:', err)
      } finally {
        setLoading(false)
      }
    }

    fetchAmbulances()
  }, [hospital])

  const handleDelete = async (ambulance) => {
    if (ambulance.status === 'onduty' || ambulance.assigned_trip_id) {
      alert('Cannot delete an ambulance that is currently on duty or has an active trip assigned.')
      return
    }

    if (window.confirm('Are you sure you want to remove this ambulance?')) {
      try {
        const { error } = await supabase
          .from('ambulance')
          .delete()
          .eq('id', ambulance.id)
          .eq('hospital_id', hospital.id)

        if (error) throw error
        setAmbulances(ambulances.filter(a => a.id !== ambulance.id))
      } catch (err) {
        console.error('Error deleting ambulance:', err)
        alert('Failed to delete ambulance. It might be linked to existing records.')
      }
    }
  }

  const handleEdit = (ambulance) => {
    setEditingAmbulance(ambulance)
    setShowForm(true)
  }

  const handleFormSubmit = async (formData) => {
    setFormLoading(true)
    try {
      if (editingAmbulance) {
        // On edit: only re-hash the PIN if the user typed a new one
        const updatePayload = { ...formData }
        if (formData.pin && formData.pin.trim() !== '') {
          updatePayload.pin = await bcrypt.hash(formData.pin, 10)
        } else {
          // Keep the existing hash — don't overwrite with empty string
          delete updatePayload.pin
        }

        const { data, error } = await supabase
          .from('ambulance')
          .update(updatePayload)
          .eq('id', editingAmbulance.id)
          .eq('hospital_id', hospital.id)
          .select()
          
        if (error) throw error
        if (data && data.length > 0) {
          setAmbulances(ambulances.map(a => a.id === editingAmbulance.id ? data[0] : a))
        }
      } else {
        // On create: always hash the PIN
        const hashedPin = await bcrypt.hash(formData.pin, 10)

        const { data, error } = await supabase
          .from('ambulance')
          .insert([{ ...formData, pin: hashedPin, hospital_id: hospital.id }])
          .select()
          
        if (error) throw error
        if (data && data.length > 0) {
          setAmbulances([data[0], ...ambulances])
        }
      }
      setShowForm(false)
      setEditingAmbulance(null)
    } catch (err) {
      console.error('Error saving ambulance:', err)
      alert('Error saving ambulance')
    } finally {
      setFormLoading(false)
    }
  }

  const closeForm = () => {
    setShowForm(false)
    setEditingAmbulance(null)
  }

  return (
    <div className="space-y-6 relative">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Ambulance Fleet</h1>
          <p className="text-slate-500 text-sm mt-1">Manage hospital ambulances and drivers</p>
        </div>
        <button 
          onClick={() => setShowForm(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
        >
          <Plus size={18} />
          Add Ambulance
        </button>
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row gap-4 justify-between items-center">
        <div className="relative w-full sm:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input 
            type="text" 
            placeholder="Search by vehicle number..." 
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center items-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div></div>
      ) : (
        <AmbulanceTable 
          ambulances={ambulances} 
          onEdit={handleEdit} 
          onDelete={handleDelete} 
        />
      )}

      {/* Modal Overlay for Form */}
      {showForm && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center p-6 border-b border-slate-200">
              <h2 className="text-xl font-bold text-slate-800">
                {editingAmbulance ? 'Edit Ambulance' : 'Add New Ambulance'}
              </h2>
              <button onClick={closeForm} className="text-slate-400 hover:text-slate-600">
                <X size={24} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto">
              <AmbulanceForm 
                initialData={editingAmbulance}
                onSubmit={handleFormSubmit}
                onCancel={closeForm}
                loading={formLoading}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Ambulances
