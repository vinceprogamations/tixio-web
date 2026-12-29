"use client";

import { useState, useEffect } from "react";
import { auth, db } from "@/lib/firebase";
import { collection, query, where, getDocs, addDoc, deleteDoc, doc, serverTimestamp } from "firebase/firestore";

interface Automation {
  id?: string;
  eventId: string;
  organizerUid: string;
  type: 'scheduled_report' | 'trigger_alert';
  name: string;
  config: any;
  active: boolean;
  createdAt?: any;
}

interface AutomationsManagerProps {
  eventId: string;
  organizerUid: string;
}

export function AutomationsManager({ eventId, organizerUid }: AutomationsManagerProps) {
  const [automations, setAutomations] = useState<Automation[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formType, setFormType] = useState<'scheduled_report' | 'trigger_alert'>('scheduled_report');

  useEffect(() => {
    loadAutomations();
  }, [eventId, organizerUid]);

  const loadAutomations = async () => {
    try {
      const q = query(
        collection(db, 'automations'),
        where('eventId', '==', eventId),
        where('organizerUid', '==', organizerUid)
      );
      const snap = await getDocs(q);
      setAutomations(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Automation)));
    } catch (error) {
      console.error('Erro ao carregar automações:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (automationId: string) => {
    if (!confirm('Tem certeza que deseja excluir esta automação?')) return;
    
    try {
      await deleteDoc(doc(db, 'automations', automationId));
      setAutomations(automations.filter(a => a.id !== automationId));
    } catch (error) {
      console.error('Erro ao excluir automação:', error);
      alert('Erro ao excluir automação');
    }
  };

  return (
    <div className="card shadow-sm border-0 mb-4">
      <div className="card-header bg-white border-bottom d-flex justify-content-between align-items-center">
        <h5 className="mb-0">
          <i className="fas fa-robot me-2 text-primary"></i>
          Automações
        </h5>
        <button
          className="btn btn-primary btn-sm"
          onClick={() => setShowForm(!showForm)}
        >
          <i className="fas fa-plus me-2"></i>
          Nova Automação
        </button>
      </div>
      <div className="card-body p-4">
        {showForm && (
          <AutomationForm
            eventId={eventId}
            organizerUid={organizerUid}
            type={formType}
            onTypeChange={setFormType}
            onSuccess={() => {
              setShowForm(false);
              loadAutomations();
            }}
            onCancel={() => setShowForm(false)}
          />
        )}

        {loading ? (
          <div className="text-center py-4">
            <div className="spinner-border text-primary" role="status">
              <span className="visually-hidden">Carregando...</span>
            </div>
          </div>
        ) : automations.length === 0 ? (
          <div className="text-center py-4 text-muted">
            <i className="fas fa-robot fa-3x mb-3"></i>
            <p>Nenhuma automação configurada.</p>
            <p className="small">Crie automações para receber relatórios agendados ou alertas automáticos.</p>
          </div>
        ) : (
          <div className="list-group">
            {automations.map(automation => (
              <div key={automation.id} className="list-group-item">
                <div className="d-flex justify-content-between align-items-start">
                  <div>
                    <h6 className="mb-1">
                      {automation.name}
                      {automation.active ? (
                        <span className="badge bg-success ms-2">Ativa</span>
                      ) : (
                        <span className="badge bg-secondary ms-2">Inativa</span>
                      )}
                    </h6>
                    <p className="mb-1 small text-muted">
                      {automation.type === 'scheduled_report' 
                        ? '📧 Relatório Agendado' 
                        : '🔔 Alerta de Gatilho'}
                    </p>
                    <small className="text-muted">
                      {automation.type === 'scheduled_report' 
                        ? `Enviar ${automation.config.reportType} para ${automation.config.email} ${automation.config.schedule}`
                        : `SE ${automation.config.condition} ENTÃO ${automation.config.action}`}
                    </small>
                  </div>
                  <button
                    className="btn btn-sm btn-outline-danger"
                    onClick={() => automation.id && handleDelete(automation.id)}
                  >
                    <i className="fas fa-trash"></i>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Formulário de criação de automação
function AutomationForm({
  eventId,
  organizerUid,
  type,
  onTypeChange,
  onSuccess,
  onCancel
}: {
  eventId: string;
  organizerUid: string;
  type: 'scheduled_report' | 'trigger_alert';
  onTypeChange: (type: 'scheduled_report' | 'trigger_alert') => void;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    reportType: 'participants',
    schedule: 'weekly',
    scheduleDay: 'monday',
    scheduleTime: '09:00',
    condition: 'sales_reach',
    conditionValue: '80',
    action: 'email',
    actionValue: ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const automation: Automation = {
        eventId,
        organizerUid,
        type,
        name: formData.name,
        active: true,
        config: type === 'scheduled_report' 
          ? {
              reportType: formData.reportType,
              email: formData.email,
              schedule: formData.schedule,
              scheduleDay: formData.scheduleDay,
              scheduleTime: formData.scheduleTime
            }
          : {
              condition: formData.condition,
              conditionValue: formData.conditionValue,
              action: formData.action,
              actionValue: formData.actionValue
            },
        createdAt: serverTimestamp()
      };

      await addDoc(collection(db, 'automations'), automation);
      onSuccess();
    } catch (error) {
      console.error('Erro ao criar automação:', error);
      alert('Erro ao criar automação');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card mb-4" style={{ backgroundColor: '#f8f9fa' }}>
      <div className="card-body">
        <div className="mb-3">
          <label className="form-label">Tipo de Automação</label>
          <div className="btn-group w-100" role="group">
            <button
              type="button"
              className={`btn ${type === 'scheduled_report' ? 'btn-primary' : 'btn-outline-primary'}`}
              onClick={() => onTypeChange('scheduled_report')}
            >
              📧 Relatório Agendado
            </button>
            <button
              type="button"
              className={`btn ${type === 'trigger_alert' ? 'btn-primary' : 'btn-outline-primary'}`}
              onClick={() => onTypeChange('trigger_alert')}
            >
              🔔 Alerta de Gatilho
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label">Nome da Automação</label>
            <input
              type="text"
              className="form-control"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              placeholder="Ex: Relatório Semanal de Vendas"
            />
          </div>

          {type === 'scheduled_report' ? (
            <>
              <div className="mb-3">
                <label className="form-label">Enviar relatório para</label>
                <input
                  type="email"
                  className="form-control"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                  placeholder="meu.email@empresa.com"
                />
              </div>
              <div className="mb-3">
                <label className="form-label">Tipo de Relatório</label>
                <select
                  className="form-select"
                  value={formData.reportType}
                  onChange={(e) => setFormData({ ...formData, reportType: e.target.value })}
                >
                  <option value="participants">Lista de Participantes (CSV)</option>
                  <option value="summary">Resumo de Vendas</option>
                </select>
              </div>
              <div className="row">
                <div className="col-md-6 mb-3">
                  <label className="form-label">Frequência</label>
                  <select
                    className="form-select"
                    value={formData.schedule}
                    onChange={(e) => setFormData({ ...formData, schedule: e.target.value })}
                  >
                    <option value="daily">Diariamente</option>
                    <option value="weekly">Semanalmente</option>
                    <option value="monthly">Mensalmente</option>
                  </select>
                </div>
                {formData.schedule === 'weekly' && (
                  <div className="col-md-6 mb-3">
                    <label className="form-label">Dia da Semana</label>
                    <select
                      className="form-select"
                      value={formData.scheduleDay}
                      onChange={(e) => setFormData({ ...formData, scheduleDay: e.target.value })}
                    >
                      <option value="monday">Segunda-feira</option>
                      <option value="tuesday">Terça-feira</option>
                      <option value="wednesday">Quarta-feira</option>
                      <option value="thursday">Quinta-feira</option>
                      <option value="friday">Sexta-feira</option>
                      <option value="saturday">Sábado</option>
                      <option value="sunday">Domingo</option>
                    </select>
                  </div>
                )}
                <div className="col-md-6 mb-3">
                  <label className="form-label">Horário</label>
                  <input
                    type="time"
                    className="form-control"
                    value={formData.scheduleTime}
                    onChange={(e) => setFormData({ ...formData, scheduleTime: e.target.value })}
                    required
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="mb-3">
                <label className="form-label">Condição (SE)</label>
                <select
                  className="form-select"
                  value={formData.condition}
                  onChange={(e) => setFormData({ ...formData, condition: e.target.value })}
                >
                  <option value="sales_reach">Vendas atingirem % da capacidade</option>
                  <option value="sales_stop">Vendas pararem por X horas</option>
                  <option value="checkins_reach">Check-ins atingirem X pessoas</option>
                </select>
              </div>
              <div className="mb-3">
                <label className="form-label">Valor da Condição</label>
                <input
                  type="text"
                  className="form-control"
                  value={formData.conditionValue}
                  onChange={(e) => setFormData({ ...formData, conditionValue: e.target.value })}
                  required
                  placeholder={formData.condition === 'sales_reach' ? '80' : formData.condition === 'sales_stop' ? '24' : '500'}
                />
              </div>
              <div className="mb-3">
                <label className="form-label">Ação (ENTÃO)</label>
                <select
                  className="form-select"
                  value={formData.action}
                  onChange={(e) => setFormData({ ...formData, action: e.target.value })}
                >
                  <option value="email">Enviar email</option>
                  <option value="push">Enviar notificação push</option>
                  <option value="sms">Enviar SMS</option>
                </select>
              </div>
              {(formData.action === 'email' || formData.action === 'sms') && (
                <div className="mb-3">
                  <label className="form-label">
                    {formData.action === 'email' ? 'Email' : 'Telefone'}
                  </label>
                  <input
                    type={formData.action === 'email' ? 'email' : 'tel'}
                    className="form-control"
                    value={formData.actionValue}
                    onChange={(e) => setFormData({ ...formData, actionValue: e.target.value })}
                    required
                    placeholder={formData.action === 'email' ? 'meu.email@empresa.com' : '(xx) 9xxxx-xxxx'}
                  />
                </div>
              )}
            </>
          )}

          <div className="d-flex gap-2">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Salvando...' : 'Criar Automação'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={onCancel}>
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

