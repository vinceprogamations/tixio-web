"use client";

import { Icon } from "@/components/Icon";
import { EmptyState } from "@/components/EmptyState";
import { SkeletonRows } from "@/components/Skeleton";
import { useToast } from "@/components/Toast";
import { useState, useEffect, useCallback } from "react";
import { LoadError } from "@/components/LoadError";
import { db } from "@/lib/firebase";
import { collection, query, where, getDocsFromServer, addDoc, deleteDoc, doc, serverTimestamp } from "firebase/firestore";

const DAYS: Record<string, string> = {
  monday: 'toda segunda-feira', tuesday: 'toda terça-feira', wednesday: 'toda quarta-feira', thursday: 'toda quinta-feira',
  friday: 'toda sexta-feira', saturday: 'todo sábado', sunday: 'todo domingo',
};
const describeReport = (config: Automation['config']) => {
  const when = config.schedule === 'daily' ? 'todos os dias' : config.schedule === 'monthly' ? 'todo dia 1º' : DAYS[config.scheduleDay];
  return `${config.reportType === 'participants' ? 'Lista de participantes' : 'Resumo de vendas'} para ${config.email}, ${when}`;
};
const describeAlert = (config: Automation['config']) => {
  const reached: Record<string, string> = {
    sales_reach: `Quando as vendas chegarem a ${config.conditionValue}% da capacidade`,
    sales_stop: `Quando ficar ${config.conditionValue} horas sem vender`,
    checkins_reach: `Quando ${config.conditionValue} pessoas fizerem check-in`,
  };
  return config.action === 'email' ? `${reached[config.condition]}, avisar ${config.actionValue}` : reached[config.condition];
};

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
  const toast = useToast();
  const [automations, setAutomations] = useState<Automation[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [formType, setFormType] = useState<'scheduled_report' | 'trigger_alert'>('scheduled_report');

  const loadAutomations = useCallback(async () => {
    try {
      const q = query(
        collection(db, 'automations'),
        where('eventId', '==', eventId),
        where('organizerUid', '==', organizerUid)
      );
      const snap = await getDocsFromServer(q);
      setAutomations(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Automation)));
      setFailed(false);
    } catch (error) {
      console.error('Erro ao carregar automações:', error);
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [eventId, organizerUid]);

  useEffect(() => {
    loadAutomations();
  }, [loadAutomations]);

  const handleDelete = async (automationId: string) => {
    if (!confirm('Tem certeza que deseja excluir esta automação?')) return;
    
    try {
      await deleteDoc(doc(db, 'automations', automationId));
      setAutomations(automations.filter(a => a.id !== automationId));
    } catch (error) {
      console.error('Erro ao excluir automação:', error);
      toast.error("Não foi possível excluir", "Tente de novo.");
    }
  };

  return (
    <div className="card shadow-sm border-0 mb-4">
      <div className="card-header bg-white border-bottom d-flex justify-content-between align-items-center">
        <h2 className="tx-section-title mb-0"><Icon name="bot" size={20} />Automações</h2>
        <button
          className="btn btn-primary btn-sm"
          onClick={() => setShowForm(!showForm)}
        >
          <Icon name="plus" className="me-2" />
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

        {failed ? (
          <LoadError title="Não conseguimos carregar as automações" onRetry={loadAutomations} />
        ) : loading ? (
          <SkeletonRows rows={2} />
        ) : automations.length === 0 ? (
          <EmptyState icon="bot" title="Nenhuma automação configurada" text="Crie uma para receber relatórios agendados ou alertas." />
        ) : (
          <div className="list-group">
            {automations.map(automation => (
              <div key={automation.id} className="list-group-item">
                <div className="d-flex justify-content-between align-items-start">
                  <div>
                    <h3 className="h6 mb-1">
                      {automation.name}
                      {automation.active ? (
                        <span className="badge bg-success ms-2">Ativa</span>
                      ) : (
                        <span className="badge bg-secondary ms-2">Inativa</span>
                      )}
                    </h3>
                    <p className="mb-1 small text-muted">
                      {automation.type === 'scheduled_report' 
                        ? 'Relatório Agendado' 
                        : 'Alerta de Gatilho'}
                    </p>
                    <small className="text-muted">
                      {automation.type === 'scheduled_report' 
                        ? describeReport(automation.config)
                        : describeAlert(automation.config)}
                    </small>
                  </div>
                  <button
                    type="button"
                    aria-label={`Excluir ${automation.name}`}
                    className="btn btn-sm btn-outline-danger"
                    onClick={() => automation.id && handleDelete(automation.id)}
                  >
                    <Icon name="trash-2" size={16} className="me-2" />Excluir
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
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    reportType: 'participants',
    schedule: 'weekly',
    scheduleDay: 'monday',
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
              scheduleDay: formData.scheduleDay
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
      toast.error("Não foi possível criar a automação", "Tente de novo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card mb-4" style={{ backgroundColor: '#f8f9fa' }}>
      <div className="card-body">
        <div className="mb-3">
          <span id="automacao-tipo" className="form-label d-block">Tipo de Automação</span>
          <div className="btn-group w-100" role="group" aria-labelledby="automacao-tipo">
            <button
              type="button"
              aria-pressed={type === 'scheduled_report'}
              className={`btn ${type === 'scheduled_report' ? 'btn-primary' : 'btn-outline-primary'}`}
              onClick={() => onTypeChange('scheduled_report')}
            >
              Relatório Agendado
            </button>
            <button
              type="button"
              aria-pressed={type === 'trigger_alert'}
              className={`btn ${type === 'trigger_alert' ? 'btn-primary' : 'btn-outline-primary'}`}
              onClick={() => onTypeChange('trigger_alert')}
            >
              Alerta de Gatilho
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label" htmlFor="automacao-campo-1">Nome da Automação</label>
            <input
              id="automacao-campo-1"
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
                <label className="form-label" htmlFor="automacao-campo-2">Enviar relatório para</label>
                <input
                  id="automacao-campo-2"
                  type="email"
                  className="form-control"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                  placeholder="meu.email@empresa.com"
                />
              </div>
              <div className="mb-3">
                <label className="form-label" htmlFor="automacao-campo-3">Tipo de Relatório</label>
                <select
                  id="automacao-campo-3"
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
                  <label className="form-label" htmlFor="automacao-campo-4">Frequência</label>
                  <select
                    id="automacao-campo-4"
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
                    <label className="form-label" htmlFor="automacao-campo-5">Dia da Semana</label>
                    <select
                      id="automacao-campo-5"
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
                <p className="form-text col-12 mt-0">O relatório chega por volta das 9h, no horário de Brasília. O mensal sai no dia 1º.</p>
              </div>
            </>
          ) : (
            <>
              <div className="mb-3">
                <label className="form-label" htmlFor="automacao-campo-6">Condição (SE)</label>
                <select
                  id="automacao-campo-6"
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
                <label className="form-label" htmlFor="automacao-campo-7">Valor da Condição</label>
                <input
                  id="automacao-campo-7"
                  type="number"
                  min="1"
                  className="form-control"
                  value={formData.conditionValue}
                  onChange={(e) => setFormData({ ...formData, conditionValue: e.target.value })}
                  required
                  placeholder={formData.condition === 'sales_reach' ? '80' : formData.condition === 'sales_stop' ? '24' : '500'}
                />
              </div>
              <div className="mb-3">
                <label className="form-label" htmlFor="automacao-campo-8">Ação (ENTÃO)</label>
                <select
                  id="automacao-campo-8"
                  className="form-select"
                  value={formData.action}
                  onChange={(e) => setFormData({ ...formData, action: e.target.value })}
                >
                  <option value="email">Enviar email</option>
                  <option value="push" disabled>Enviar notificação push (em breve)</option>
                  <option value="sms" disabled>Enviar SMS (em breve)</option>
                </select>
              </div>
              {(formData.action === 'email' || formData.action === 'sms') && (
                <div className="mb-3">
                  <label className="form-label" htmlFor="automacao-campo-9">
                    {formData.action === 'email' ? 'Email' : 'Telefone'}
                  </label>
                  <input
                    id="automacao-campo-9"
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

