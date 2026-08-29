import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Search, Filter, X, Truck } from 'lucide-react'
import PatientTable from '../components/PatientTable'
import PatientForm from '../components/PatientForm'
import { supabase } from '../lib/supabase'

const Patients = ({ hospital }) => {
  const [patients, setPatients] = useState([])
  const [loading, setLoading] = useState(true)
  const [assignModalOpen, setAssignModalOpen] = useState(false)
  const [patientToAssign, setPatientToAssign] = useState(null)
  const [availableAmbulances, setAvailableAmbulances] = useState([])
  const [modalLoading, setModalLoading] = useState(false)

  // Edit Patient State
  const [showEditModal, setShowEditModal] = useState(false)
  const [editingPatient, setEditingPatient] = useState(null)
  const [editLoading, setEditLoading] = useState(false)

  useEffect(() => {
    if (!hospital?.id) return

    const fetchPatients = async () => {
      try {
        const { data, error } = await supabase
          .from('patient')
          .select('*')
          .eq('hospital_id', hospital.id)
          .order('created_at', { ascending: false })

        if (error) throw error
        setPatients(data || [])
      } catch (err) {
        console.error('Error fetching patients:', err)
      } finally {
        setLoading(false)
      }
    }

    fetchPatients()
  }, [hospital])

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this patient?')) {
      try {
        const { error } = await supabase
          .from('patient')
          .delete()
          .eq('id', id)
          .eq('hospital_id', hospital.id)

        if (error) throw error
        setPatients(patients.filter(p => p.id !== id))
      } catch (err) {
        console.error('Error deleting patient:', err)
        alert('Failed to delete patient.')
      }
    }
  }

  const handleEdit = (patient) => {
    setEditingPatient(patient)
    setShowEditModal(true)
  }

  const handleEditSubmit = async (formData) => {
    setEditLoading(true)
    try {
      const { data, error } = await supabase
        .from('patient')
        .update(formData)
        .eq('id', editingPatient.id)
        .eq('hospital_id', hospital.id)
        .select()

      if (error) throw error

      if (data && data.length > 0) {
        setPatients(patients.map(p => p.id === editingPatient.id ? data[0] : p))
      }
      setShowEditModal(false)
      setEditingPatient(null)
    } catch (err) {
      console.error('Error updating patient:', err)
      alert('Failed to update patient details.')
    } finally {
      setEditLoading(false)
    }
  }

  const handleComplete = async (patient) => {
    if (window.confirm('Mark this trip as completed successfully?')) {
      try {
        const { error } = await supabase.rpc('complete_trip', { p_patient_id: patient.id })
        if (error) throw error
        setPatients(patients.map(p => p.id === patient.id ? { ...p, status: 'success' } : p))
      } catch (err) {
        console.error('Error completing trip:', err)
        alert('Failed to complete trip.')
      }
    }
  }

  const handleCancelTrip = async (patient) => {
    if (window.confirm('Are you sure you want to cancel this trip?')) {
      try {
        const { error } = await supabase.rpc('cancel_trip', { p_patient_id: patient.id })
        if (error) throw error
        setPatients(patients.map(p => p.id === patient.id ? { ...p, status: 'cancel' } : p))
      } catch (err) {
        console.error('Error canceling trip:', err)
        alert('Failed to cancel trip.')
      }
    }
  }

  const handleAssign = async (patient) => {
    setPatientToAssign(patient)
    setAssignModalOpen(true)
    setModalLoading(true)

    try {
      const { data, error } = await supabase
        .from('ambulance')
        .select('*')
        .eq('hospital_id', hospital.id)
        .eq('status', 'idle')

      if (error) throw error
      setAvailableAmbulances(data || [])
    } catch (err) {
      console.error('Error fetching available ambulances:', err)
      alert('Failed to load available ambulances.')
    } finally {
      setModalLoading(false)
    }
  }

  const confirmAssignment = async (ambulanceId, ambulancePhone) => {
    setModalLoading(true)
    try {
      const { error } = await supabase.rpc('assign_ambulance', {
        p_patient_id: patientToAssign.id,
        p_ambulance_id: ambulanceId
      })

      if (error) throw error

      // Update local state
      setPatients(patients.map(p =>
        p.id === patientToAssign.id
          ? { ...p, ambulance_id: ambulanceId, ambulance_ph: ambulancePhone, status: 'assign' }
          : p
      ))

      setAssignModalOpen(false)
      setPatientToAssign(null)
      alert('Ambulance successfully assigned!')
    } catch (err) {
      console.error('Error assigning ambulance:', err)
      alert('Failed to assign ambulance. It might have been taken by another dispatcher.')
    } finally {
      setModalLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Patients</h1>
          <p className="text-slate-500 text-sm mt-1">Manage all hospital patients</p>
        </div>
        <Link
          to="/add-patient"
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
        >
          <Plus size={18} />
          Add Patient
        </Link>
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row gap-4 justify-between items-center">
        <div className="relative w-full sm:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            type="text"
            placeholder="Search patients by name..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
          />
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
          <button className="flex items-center gap-2 px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 w-full sm:w-auto justify-center">
            <Filter size={16} />
            Filter
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center items-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div></div>
      ) : (
        <PatientTable
          patients={patients}
          onDelete={handleDelete}
          onEdit={handleEdit}
          onComplete={handleComplete}
          onCancelTrip={handleCancelTrip}
          onAssign={handleAssign}
        />
      )}

      {/* Assign Ambulance Modal */}
      {assignModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center p-6 border-b border-slate-200">
              <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                <Truck className="text-blue-600" /> Assign Ambulance
              </h2>
              <button onClick={() => setAssignModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={24} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto">
              <p className="text-sm text-slate-600 mb-4">
                Select an available ambulance to assign to <strong>{patientToAssign?.name}</strong>.
              </p>

              {modalLoading && availableAmbulances.length === 0 ? (
                <div className="flex justify-center p-8"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div></div>
              ) : availableAmbulances.length === 0 ? (
                <div className="bg-amber-50 text-amber-700 p-4 rounded-lg text-center border border-amber-100">
                  No idle ambulances available right now. Please free up an ambulance first.
                </div>
              ) : (
                <div className="space-y-3">
                  {availableAmbulances.map(amb => (
                    <div key={amb.id} className="border border-slate-200 rounded-lg p-4 hover:border-blue-300 hover:bg-blue-50 transition-colors flex justify-between items-center">
                      <div>
                        <div className="font-bold text-slate-800">{amb.ambulance_id}</div>
                        {/* <div className="text-sm text-slate-500">Phone: {amb.phone_no} | PIN: <span className="font-mono">{amb.pin}</span></div> */}
                      </div>
                      <button
                        disabled={modalLoading}
                        onClick={() => confirmAssignment(amb.id, amb.phone_no)}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-70"
                      >
                        Assign
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end">
              <button
                onClick={() => setAssignModalOpen(false)}
                className="px-4 py-2 text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors font-medium text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Edit Patient Modal */}
      {showEditModal && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center p-6 border-b border-slate-200">
              <h2 className="text-xl font-bold text-slate-800">
                Edit Patient Details
              </h2>
              <button
                onClick={() => {
                  setShowEditModal(false)
                  setEditingPatient(null)
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={24} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto">
              <PatientForm
                initialData={editingPatient}
                onSubmit={handleEditSubmit}
                onCancel={() => {
                  setShowEditModal(false)
                  setEditingPatient(null)
                }}
                loading={editLoading}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Patients
