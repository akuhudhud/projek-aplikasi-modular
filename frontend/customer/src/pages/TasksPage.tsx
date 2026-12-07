import type { CustomerTaskItem } from '../features/tasks/useCustomerTasks';

import {
    formatCustomerDate,
    formatCustomerTaskStatus,
} from '../customerPresentation';

type TasksPageProps = {
    tasks: CustomerTaskItem[];
    tasksLoading: boolean;
    tasksError: string;
    taskPage: number;
    taskLastPage: number;
    onOpenTask: (item: CustomerTaskItem) => void;
    onPageChange: (page: number) => void;
};

export default function TasksPage({
    tasks,
    tasksLoading,
    tasksError,
    taskPage,
    taskLastPage,
    onOpenTask,
    onPageChange,
}: TasksPageProps) {
    return (
        <div className="sr-tasks-page">
            <section className="customer-panel">
                <div className="customer-section-heading">
                    <div>
                        <h2>Pesanan Saya</h2>
                        <p>
                            Semua Custom Delivery yang telah anda buat,
                            termasuk pesanan aktif dan yang telah selesai.
                        </p>
                    </div>

                    <span>{tasks.length} pesanan</span>
                </div>

                {tasksLoading ? (
                    <p>Memuatkan senarai pesanan...</p>
                ) : tasksError ? (
                    <p role="alert">{tasksError}</p>
                ) : tasks.length === 0 ? (
                    <section className="customer-empty">
                        <h3>Belum Ada Pesanan</h3>
                        <p>
                            Custom Delivery yang anda buat akan
                            dipaparkan di sini.
                        </p>
                    </section>
                ) : (
                    <>
                        <div className="customer-task-list">
                            {tasks.map((item) => (
                                <button
                                    className="customer-task-card"
                                    type="button"
                                    key={item.custom_delivery_id}
                                    onClick={() => onOpenTask(item)}
                                >
                                    <span className="customer-task-card-top">
                                        CUSTOM DELIVERY
                                    </span>

                                    <strong>
                                        {item.description || 'Custom Delivery'}
                                    </strong>

                                    <span>
                                        ID Custom Delivery: {item.custom_delivery_id}
                                    </span>

                                    <span>
                                        Status: {formatCustomerTaskStatus(item.status)}
                                    </span>

                                    <span>
                                        {formatCustomerDate(item.created_at)}
                                    </span>
                                </button>
                            ))}
                        </div>

                        <div className="customer-pagination">
                            <button
                                type="button"
                                disabled={taskPage <= 1 || tasksLoading}
                                onClick={() => onPageChange(taskPage - 1)}
                            >
                                Sebelum
                            </button>

                            <span>
                                {taskPage} / {taskLastPage}
                            </span>

                            <button
                                type="button"
                                disabled={
                                    taskPage >= taskLastPage || tasksLoading
                                }
                                onClick={() => onPageChange(taskPage + 1)}
                            >
                                Seterusnya
                            </button>
                        </div>
                    </>
                )}
            </section>
        </div>
    );
}
