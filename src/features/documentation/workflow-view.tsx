import { useEffect, useState } from 'react';
import { Icon } from './icons';
import { panelStyle } from './shared';
import type { WorkflowData, WorkflowNodeConfig, WorkflowTemplate } from './types';

type WorkflowViewProps = {
  workflow: WorkflowData;
  selectedNodeId: string;
  onSelectNode: (nodeId: string) => void;
  onApplyNode: (nodeId: string, config: Partial<WorkflowNodeConfig>) => Promise<void> | void;
  animationNonce: number;
  onSendForReview: () => void;
  onSay: (text: string, kind?: 'warn' | 'err' | '') => void;
};

const ROLE_OPTIONS = [
  'Subject matter expert',
  'QA reviewer',
  'Regulatory reviewer',
  'QA director',
  'Author',
  'Effective release',
];

export function WorkflowView({
  workflow,
  selectedNodeId,
  onSelectNode,
  onApplyNode,
  animationNonce,
  onSendForReview,
  onSay,
}: WorkflowViewProps) {
  const [selectedTemplate, setSelectedTemplate] = useState(
    workflow.activeTemplate ?? workflow.templates[0]?.name ?? ''
  );
  const [revealIn, setRevealIn] = useState(false);
  const [cardsIn, setCardsIn] = useState(false);
  const [routeDrawn, setRouteDrawn] = useState(false);

  const selectedConfig: WorkflowNodeConfig = workflow.nodeConfigs[selectedNodeId] ??
    workflow.nodeConfigs.gate ?? {
      title: 'Workflow node',
      nodeId: selectedNodeId,
      owner: '',
      dueDate: '',
      requiredRole: 'Subject matter expert',
      parallelApproval: false,
      evidenceRequired: true,
      escalationPath: '',
    };

  const [form, setForm] = useState<WorkflowNodeConfig>(selectedConfig);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    setForm(selectedConfig);
  }, [selectedNodeId, workflow]);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setRevealIn(false);
    setCardsIn(false);
    setRouteDrawn(false);
    const t0 = window.setTimeout(() => setRouteDrawn(true), 20);
    const t1 = window.setTimeout(() => setRevealIn(true), reduce ? 0 : 320);
    const t2 = window.setTimeout(() => setCardsIn(true), reduce ? 0 : 780);
    return () => {
      window.clearTimeout(t0);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [animationNonce]);

  const mainNodes = workflow.nodes.filter((node) => node.kind !== 'reviewer');
  const reviewerNodes = workflow.nodes.filter((node) => node.kind === 'reviewer');
  const rolesForSelect = ROLE_OPTIONS.includes(form.requiredRole)
    ? ROLE_OPTIONS
    : [...ROLE_OPTIONS, form.requiredRole];

  const apply = async () => {
    setApplying(true);
    try {
      await onApplyNode(selectedNodeId, form);
    } finally {
      setApplying(false);
    }
  };

  return (
    <>
      <div className="command">
        <div>
          <div className="lbl crumb">Workflow / Studio</div>
          <h1>Document change control route</h1>
        </div>
        <div className="command-actions">
          <button
            className="btn"
            onClick={() =>
              onSay(
                `Route template "${selectedTemplate}" saved. Configuration is versioned and requires QA Director approval before execution.`
              )
            }
            type="button"
            data-testid="save-template"
          >
            Save template
          </button>
          <button
            className="btn"
            onClick={() =>
              onSay(
                'Route validated: every stage has an owner, a due date, and an evidence requirement.'
              )
            }
            type="button"
            data-testid="validate-route"
          >
            Validate route
          </button>
          <button
            className="btn btn-primary"
            onClick={onSendForReview}
            type="button"
            data-testid="send-for-review"
          >
            <Icon name="i-arrow" />
            Send for review
          </button>
        </div>
      </div>

      <div className="split-3" style={{ marginTop: 22 }}>
        <div>
          <h2 className="lbl" style={{ marginBottom: 10 }}>
            Workflow templates
          </h2>
          {workflow.templates.map((template: WorkflowTemplate) => (
            <button
              key={template.id}
              className="tpl"
              aria-pressed={selectedTemplate === template.name}
              onClick={() => setSelectedTemplate(template.name)}
              type="button"
              data-testid={`workflow-template-${template.id}`}
            >
              <span className="t">{template.name}</span>
              <span className="m">{template.meta}</span>
            </button>
          ))}
          <div className="reason" style={{ marginTop: 14 }}>
            Route templates are validated content. Changing stage logic requires a change request
            and re-validation of the workflow engine configuration.
          </div>
        </div>

        <div>
          <div className="wf-canvas">
            <div className="wf-inner" id="wfInner">
              <svg className="wf-svg" viewBox="0 0 1240 390" aria-hidden="true">
                <defs>
                  <marker
                    id="ah2"
                    viewBox="0 0 8 8"
                    refX="6.5"
                    refY="4"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto"
                  >
                    <path d="M0 0l7 4-7 4z" fill="#C8C3B9" />
                  </marker>
                  <marker
                    id="ah3"
                    viewBox="0 0 8 8"
                    refX="6.5"
                    refY="4"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto"
                  >
                    <path d="M0 0l7 4-7 4z" fill="#D5A33B" />
                  </marker>
                </defs>
                <path
                  d="M184 96h40"
                  stroke="#C8C3B9"
                  strokeWidth="2"
                  fill="none"
                  markerEnd="url(#ah2)"
                />
                <path
                  d="M384 96h40"
                  stroke="#C8C3B9"
                  strokeWidth="2"
                  fill="none"
                  markerEnd="url(#ah2)"
                />
                <path
                  d="M584 96h40"
                  stroke="#C8C3B9"
                  strokeWidth="2"
                  fill="none"
                  markerEnd="url(#ah2)"
                />
                <path
                  d="M784 96h40"
                  stroke="#C8C3B9"
                  strokeWidth="2"
                  fill="none"
                  markerEnd="url(#ah2)"
                />
                <path
                  d="M984 96h40"
                  stroke="#C8C3B9"
                  strokeWidth="2"
                  fill="none"
                  markerEnd="url(#ah2)"
                />
                <path
                  className="wf-route"
                  d="M184 96h40M384 96h40M584 96h40M784 96h40M984 96h40"
                  stroke="#D5A33B"
                  strokeWidth="2"
                  fill="none"
                  strokeDasharray="1"
                  style={{
                    strokeDashoffset: routeDrawn ? 0 : 1,
                    transition: 'stroke-dashoffset .9s cubic-bezier(.22,1,.36,1)',
                  }}
                />
                <path
                  d="M304 168v26H184v22M304 194h240v22M304 194h420v22"
                  stroke="#D5A33B"
                  strokeWidth="1.6"
                  fill="none"
                  strokeDasharray="4 4"
                />
              </svg>

              {mainNodes.map((node) => (
                <button
                  key={node.nodeId}
                  className={`wf-node${selectedNodeId === node.nodeId ? ' sel' : ''}`}
                  data-node={node.nodeId}
                  data-state={node.state}
                  style={panelStyle(node.left, node.top)}
                  onClick={() => onSelectNode(node.nodeId)}
                  type="button"
                  data-testid={`wf-node-${node.nodeId}`}
                >
                  <div className="n-lbl">{node.stageLabel}</div>
                  <div className="n-title">{node.title}</div>
                  <div className="n-meta">{node.meta}</div>
                </button>
              ))}

              {reviewerNodes.map((node) => (
                <button
                  key={node.nodeId}
                  className={`wf-node reveal${revealIn ? ' in' : ''}${
                    selectedNodeId === node.nodeId ? ' sel' : ''
                  }`}
                  data-node={node.nodeId}
                  data-state={node.state}
                  style={panelStyle(node.left, node.top)}
                  onClick={() => onSelectNode(node.nodeId)}
                  type="button"
                  data-testid={`wf-node-${node.nodeId}`}
                >
                  <div className="n-lbl">{node.stageLabel}</div>
                  <div className="n-title">{node.title}</div>
                  <div className="n-meta">{node.meta}</div>
                </button>
              ))}

              <div
                className="wf-gate"
                style={panelStyle(workflow.gate.left, workflow.gate.top, workflow.gate.width)}
              >
                <div className="g-lbl">{workflow.gate.label}</div>
              </div>

              {workflow.signatureEvidence.map((card, index) => (
                <div
                  key={`${card.who}-${index}`}
                  className={`sig-card${cardsIn ? ' in' : ''}`}
                  style={panelStyle(card.left, card.top)}
                >
                  <div className="s-who">{card.who}</div>
                  <div className="s-meta" dangerouslySetInnerHTML={{ __html: card.meta }} />
                </div>
              ))}
            </div>
          </div>

          <div className="wf-legend">
            <span>
              <span className="swatch" style={{ background: 'var(--green)' }} />
              Stage complete with signature
            </span>
            <span>
              <span className="swatch" style={{ background: 'var(--amber)' }} />
              Current stage / gate open
            </span>
            <span>
              <span className="swatch" style={{ background: 'var(--line)' }} />
              Not started
            </span>
            <span>
              <span
                className="swatch"
                style={{
                  border: '1px dashed var(--amber)',
                  background: 'rgba(213,163,59,.12)',
                }}
              />
              Parallel approval required
            </span>
          </div>
          <div className="reason" style={{ marginTop: 12 }}>
            Route-line animation confirms the sequence of control: draft → parallel SME gate → QA →
            regulatory → final approval → effective. Every stage transition writes an audit event.
          </div>
        </div>

        <div className="inspector" id="nodeInspector">
          <h3>{selectedConfig.title}</h3>
          <div className="sub">
            Node ID: {selectedConfig.nodeId} / Route: {selectedTemplate}
          </div>
          <div className="field">
            <label htmlFor="inspOwner">Owner</label>
            <input
              id="inspOwner"
              className="mono-in"
              value={form.owner}
              onChange={(event) => setForm({ ...form, owner: event.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="inspDue">Due date</label>
            <input
              id="inspDue"
              className="mono-in"
              value={form.dueDate}
              onChange={(event) => setForm({ ...form, dueDate: event.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="inspRole">Required role</label>
            <select
              id="inspRole"
              value={form.requiredRole}
              onChange={(event) => setForm({ ...form, requiredRole: event.target.value })}
            >
              {rolesForSelect.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </div>
          <label className="checkline">
            <input
              type="checkbox"
              checked={form.parallelApproval}
              onChange={(event) => setForm({ ...form, parallelApproval: event.target.checked })}
            />
            Parallel approval (all reviewers must sign)
          </label>
          <label className="checkline">
            <input
              type="checkbox"
              checked={form.evidenceRequired}
              onChange={(event) => setForm({ ...form, evidenceRequired: event.target.checked })}
            />
            Evidence required (signature record retained)
          </label>
          <div className="field" style={{ marginTop: 12 }}>
            <label htmlFor="inspEsc">Escalation path</label>
            <input
              id="inspEsc"
              className="mono-in"
              value={form.escalationPath}
              onChange={(event) => setForm({ ...form, escalationPath: event.target.value })}
            />
          </div>
          <button
            className="btn btn-block"
            onClick={apply}
            disabled={applying}
            type="button"
            data-testid="apply-route"
          >
            {applying ? 'Applying…' : 'Apply to route'}
          </button>
          <div className="reason">
            Configuration changes are versioned and require QA Director approval before the route
            can be executed.
          </div>
        </div>
      </div>
    </>
  );
}
