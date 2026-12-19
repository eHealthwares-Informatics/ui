import { Icon } from './icons';
import { StatusBadge, sanitizeHtml } from './shared';
import type { ReviewTask, SignMeaning } from './types';

type QueueViewProps = {
  tasks: ReviewTask[];
  openCount: number;
  selectedTaskId: string;
  onSelectTask: (taskId: string) => void;
  onSign: (meaning: SignMeaning, task?: ReviewTask) => void;
  onCompare: (task?: ReviewTask) => void;
  onSay: (text: string, kind?: 'warn' | 'err' | '') => void;
};

export function QueueView({
  tasks,
  openCount,
  selectedTaskId,
  onSelectTask,
  onSign,
  onCompare,
  onSay,
}: QueueViewProps) {
  const selectedTask = tasks.find((task) => task.taskId === selectedTaskId) ?? tasks[0];

  return (
    <>
      <div className="command">
        <div>
          <div className="lbl crumb">Document control / My review queue</div>
          <h1>Review tasks</h1>
        </div>
        <div className="command-actions">
          <button
            className="btn"
            onClick={() =>
              onSay(
                'Reassign requires a named reviewer and a reason. Choose a reviewer in the task preview.'
              )
            }
            type="button"
            data-testid="reassign-task"
          >
            Reassign task
          </button>
          <button
            className="btn"
            onClick={() =>
              onSay(
                'Extension request logged for the QA Director. The due date remains visible until approved.'
              )
            }
            type="button"
            data-testid="request-extension"
          >
            Request extension
          </button>
          <button
            className="btn btn-primary"
            onClick={() => onSign('Reviewed', selectedTask)}
            type="button"
            data-testid="sign-review-task-top"
          >
            <Icon name="i-stamp" />
            Sign review task
          </button>
        </div>
      </div>

      <div className="status-strip warn" style={{ marginTop: 16 }}>
        <Icon name="i-alert" />
        <span>
          1 review task is overdue. Escalation path: QA Director (R. Patel). Overdue review affects
          effective date 18 Feb 2025.
        </span>
      </div>

      <div className="split-2" style={{ marginTop: 22 }}>
        <div>
          <h2 className="lbl" style={{ marginBottom: 10 }}>
            Assigned tasks — {openCount} open
          </h2>
          <div id="taskList">
            {tasks.map((task) => {
              const selected = task.taskId === selectedTask?.taskId;
              return (
                <button
                  key={task.taskId}
                  className="tpl"
                  data-task={task.documentId}
                  aria-pressed={selected}
                  onClick={() => onSelectTask(task.taskId)}
                  type="button"
                  data-testid={`task-${task.taskId}`}
                >
                  <span className="t">
                    {task.documentId} / v{task.version}
                  </span>
                  <span className="m">
                    {task.type} · {task.group} · due {task.dueDate}
                  </span>
                  <span style={{ display: 'block', marginTop: 8 }}>
                    <span className={`badge ${task.urgent ? 'b-overdue' : 'b-review'}`}>
                      <Icon name={task.urgent ? 'i-alert' : 'i-clock'} />
                      {task.status}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="pane">
            <div className="pane-head">
              <div>
                <div className="lbl">Task preview</div>
                <div className="v" id="taskPreviewId">
                  {selectedTask ? `${selectedTask.documentId} / v${selectedTask.version}` : '—'}
                </div>
              </div>
              {selectedTask ? (
                <StatusBadge status={selectedTask.urgent ? 'Overdue' : 'In review'} />
              ) : (
                <StatusBadge status="Draft" />
              )}
            </div>
            <div
              className="pane-body"
              id="taskPreviewBody"
              dangerouslySetInnerHTML={sanitizeHtml(selectedTask?.preview ?? '')}
            />
          </div>
          <div
            style={{
              display: 'flex',
              gap: 10,
              flexWrap: 'wrap',
              marginTop: 16,
            }}
          >
            <button
              className="btn btn-primary"
              onClick={() => onSign('Reviewed', selectedTask)}
              type="button"
              data-testid="sign-review-task"
            >
              <Icon name="i-stamp" />
              Sign review task
            </button>
            <button
              className="btn"
              onClick={() => onSign('Rejected', selectedTask)}
              type="button"
              data-testid="reject-review-task"
            >
              <Icon name="i-x" />
              Reject with comment
            </button>
            <button
              className="btn"
              onClick={() => onCompare(selectedTask)}
              type="button"
              data-testid="queue-compare"
            >
              <Icon name="i-compare" />
              Compare {selectedTask ? `v${selectedTask.version}` : 'versions'} to previous
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
