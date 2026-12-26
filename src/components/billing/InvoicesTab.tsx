import React, { useEffect, useState } from "react";
import {
  Button,
  Card,
  Col,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import {
  DeleteOutlined,
  DollarOutlined,
  DownloadOutlined,
  MinusCircleOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import {
  InvoiceRecord,
  InvoiceSummary,
  invoiceService,
} from "@/service/invoice.service";
import { exportJsonToExcel } from "@/utils/excelHelper";

const { Text } = Typography;

const statusColor = (status: string) => {
  switch (status) {
    case "paid":
      return "green";
    case "partial":
      return "blue";
    case "overdue":
      return "red";
    case "issued":
      return "geekblue";
    case "cancelled":
      return "default";
    default:
      return "gold";
  }
};

export const InvoicesTab: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [summary, setSummary] = useState<InvoiceSummary | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [paymentTarget, setPaymentTarget] = useState<InvoiceRecord | null>(null);
  const [createForm] = Form.useForm();
  const [paymentForm] = Form.useForm();

  const loadData = async () => {
    setLoading(true);
    try {
      const [listData, sumData] = await Promise.all([
        invoiceService.list(),
        invoiceService.summary(),
      ]);
      setInvoices(listData);
      setSummary(sumData);
    } catch (err: any) {
      message.error(err?.response?.data?.message || "Failed to load invoices");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (values: any) => {
    try {
      await invoiceService.create({
        customerName: values.customerName,
        projectName: values.projectName,
        issueDate: dayjs(values.issueDate).format("YYYY-MM-DD"),
        dueDate: dayjs(values.dueDate).format("YYYY-MM-DD"),
        discount: Number(values.discount || 0),
        vatRate: Number(values.vatRate ?? 13),
        status: values.status || "issued",
        notes: values.notes,
        lineItems: (values.lineItems || []).map((li: any) => ({
          description: li.description,
          quantity: Number(li.quantity || 1),
          rate: Number(li.rate || 0),
        })),
      });
      message.success("Invoice created");
      setCreateOpen(false);
      createForm.resetFields();
      loadData();
    } catch (err: any) {
      message.error(err?.response?.data?.message || "Failed to create invoice");
    }
  };

  const handleRecordPayment = async (values: any) => {
    if (!paymentTarget) return;
    try {
      await invoiceService.recordPayment(paymentTarget.id, {
        amount: Number(values.amount),
        paymentDate: dayjs(values.paymentDate).format("YYYY-MM-DD"),
        method: values.method,
        referenceNo: values.referenceNo,
        notes: values.notes,
      });
      message.success("Payment recorded");
      setPaymentTarget(null);
      paymentForm.resetFields();
      loadData();
    } catch (err: any) {
      message.error(err?.response?.data?.message || "Failed to record payment");
    }
  };

  const handleExport = () => {
    const rows = invoices.map((inv) => ({
      "Invoice #": inv.invoiceNumber,
      Client: inv.customerName || "-",
      Project: inv.projectName || "-",
      "Issue Date": inv.issueDate,
      "Due Date": inv.dueDate,
      Subtotal: inv.subtotal,
      Discount: inv.discount,
      VAT: inv.vatAmount,
      "Grand Total": inv.grandTotal,
      Paid: inv.paidAmount,
      "Balance Due": inv.balanceDue,
      Status: inv.status,
    }));
    void exportJsonToExcel(rows, "Invoices", "Artha_Invoices_Receivables.xlsx");
  };

  return (
    <div className="space-y-4">
      <Row gutter={[12, 12]}>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic
              title="Total Billed"
              value={summary?.totalBilled ?? 0}
              prefix="NRs."
              precision={2}
            />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic
              title="Collected"
              value={summary?.totalCollected ?? 0}
              prefix="NRs."
              precision={2}
              valueStyle={{ color: "#15803d" }}
            />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic
              title="Outstanding"
              value={summary?.totalOutstanding ?? 0}
              prefix="NRs."
              precision={2}
              valueStyle={{ color: "#0c66e4" }}
            />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic
              title="Overdue Invoices"
              value={summary?.overdueCount ?? 0}
              valueStyle={{ color: (summary?.overdueCount ?? 0) > 0 ? "#dc2626" : "#64748b" }}
            />
          </Card>
        </Col>
      </Row>

      {summary && (
        <div className="flex flex-wrap gap-2 items-center text-xs">
          <Text strong>Aging Buckets:</Text>
          <Tag color="green">Current: NRs. {summary.aging.current}</Tag>
          <Tag color="gold">0–30d: NRs. {summary.aging.days0To30}</Tag>
          <Tag color="orange">31–60d: NRs. {summary.aging.days31To60}</Tag>
          <Tag color="volcano">61–90d: NRs. {summary.aging.days61To90}</Tag>
          <Tag color="red">90+d: NRs. {summary.aging.days90Plus}</Tag>
        </div>
      )}

      <div className="flex justify-end gap-2">
        <Button icon={<DownloadOutlined />} onClick={handleExport}>
          Export Excel
        </Button>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => {
            createForm.setFieldsValue({
              issueDate: dayjs(),
              dueDate: dayjs().add(15, "day"),
              vatRate: 13,
              discount: 0,
              status: "issued",
              lineItems: [{ description: "", quantity: 1, rate: 0 }],
            });
            setCreateOpen(true);
          }}
        >
          Create Invoice
        </Button>
      </div>

      <Table
        rowKey="id"
        loading={loading}
        dataSource={invoices}
        scroll={{ x: "max-content" }}
        columns={[
          {
            title: "Invoice #",
            dataIndex: "invoiceNumber",
            render: (v) => <Text strong code>{v}</Text>,
          },
          { title: "Client", dataIndex: "customerName", render: (v) => v || "-" },
          { title: "Project", dataIndex: "projectName", render: (v) => v || "-" },
          { title: "Due Date", dataIndex: "dueDate" },
          {
            title: "Total",
            dataIndex: "grandTotal",
            render: (v) => `NRs. ${Number(v).toFixed(2)}`,
          },
          {
            title: "Paid",
            dataIndex: "paidAmount",
            render: (v) => `NRs. ${Number(v).toFixed(2)}`,
          },
          {
            title: "Balance",
            dataIndex: "balanceDue",
            render: (v) => (
              <Text strong={Number(v) > 0}>NRs. {Number(v).toFixed(2)}</Text>
            ),
          },
          {
            title: "Status",
            dataIndex: "status",
            render: (v) => <Tag color={statusColor(v)}>{String(v).toUpperCase()}</Tag>,
          },
          {
            title: "Actions",
            render: (_, rec) => (
              <Space>
                {rec.balanceDue > 0 && rec.status !== "cancelled" && (
                  <Button
                    size="small"
                    type="primary"
                    icon={<DollarOutlined />}
                    onClick={() => {
                      setPaymentTarget(rec);
                      paymentForm.setFieldsValue({
                        amount: rec.balanceDue,
                        paymentDate: dayjs(),
                        method: "bank",
                      });
                    }}
                  >
                    Record Payment
                  </Button>
                )}
                {rec.status === "draft" && (
                  <Popconfirm
                    title="Delete this draft invoice?"
                    onConfirm={async () => {
                      await invoiceService.remove(rec.id);
                      message.success("Draft deleted");
                      loadData();
                    }}
                  >
                    <Button danger size="small" icon={<DeleteOutlined />} />
                  </Popconfirm>
                )}
              </Space>
            ),
          },
        ]}
      />

      {/* Create Invoice Modal */}
      <Modal
        title="Create Invoice"
        open={createOpen}
        width={760}
        onCancel={() => setCreateOpen(false)}
        onOk={() => createForm.submit()}
        okText="Save Invoice"
      >
        <Form form={createForm} layout="vertical" onFinish={handleCreate}>
          <Row gutter={12}>
            <Col xs={24} md={12}>
              <Form.Item
                name="customerName"
                label="Client Name"
                rules={[{ required: true }]}
              >
                <Input placeholder="e.g. Everest Traders Pvt. Ltd." />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="projectName" label="Project Name (optional)">
                <Input placeholder="e.g. Statutory Audit FY82/83" />
              </Form.Item>
            </Col>
            <Col xs={12} md={6}>
              <Form.Item name="issueDate" label="Issue Date" rules={[{ required: true }]}>
                <DatePicker className="w-full" />
              </Form.Item>
            </Col>
            <Col xs={12} md={6}>
              <Form.Item name="dueDate" label="Due Date" rules={[{ required: true }]}>
                <DatePicker className="w-full" />
              </Form.Item>
            </Col>
            <Col xs={12} md={6}>
              <Form.Item name="discount" label="Discount (NRs.)">
                <InputNumber min={0} className="w-full" />
              </Form.Item>
            </Col>
            <Col xs={12} md={6}>
              <Form.Item name="vatRate" label="VAT Rate (%)">
                <InputNumber min={0} max={100} className="w-full" />
              </Form.Item>
            </Col>
          </Row>

          <Form.List name="lineItems">
            {(fields, { add, remove }) => (
              <div className="space-y-2 mb-3">
                <Text strong>Line Items</Text>
                {fields.map(({ key, name }) => (
                  <Row key={key} gutter={8} align="middle">
                    <Col xs={24} md={12}>
                      <Form.Item
                        name={[name, "description"]}
                        rules={[{ required: true, message: "Description required" }]}
                        className="mb-1"
                      >
                        <Input placeholder="Service description" />
                      </Form.Item>
                    </Col>
                    <Col xs={10} md={4}>
                      <Form.Item
                        name={[name, "quantity"]}
                        rules={[{ required: true }]}
                        className="mb-1"
                      >
                        <InputNumber min={0.01} placeholder="Qty" className="w-full" />
                      </Form.Item>
                    </Col>
                    <Col xs={10} md={6}>
                      <Form.Item
                        name={[name, "rate"]}
                        rules={[{ required: true }]}
                        className="mb-1"
                      >
                        <InputNumber min={0} placeholder="Rate" className="w-full" />
                      </Form.Item>
                    </Col>
                    <Col xs={4} md={2}>
                      {fields.length > 1 && (
                        <Button
                          type="text"
                          danger
                          icon={<MinusCircleOutlined />}
                          onClick={() => remove(name)}
                        />
                      )}
                    </Col>
                  </Row>
                ))}
                <Button
                  type="dashed"
                  onClick={() => add({ description: "", quantity: 1, rate: 0 })}
                  icon={<PlusOutlined />}
                >
                  Add Line Item
                </Button>
              </div>
            )}
          </Form.List>

          <Form.Item name="notes" label="Notes">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        title={`Record Payment — ${paymentTarget?.invoiceNumber || ""}`}
        open={Boolean(paymentTarget)}
        onCancel={() => setPaymentTarget(null)}
        onOk={() => paymentForm.submit()}
        okText="Save Payment"
      >
        <Form form={paymentForm} layout="vertical" onFinish={handleRecordPayment}>
          <Form.Item
            name="amount"
            label={`Amount (Balance Due: NRs. ${paymentTarget?.balanceDue ?? 0})`}
            rules={[{ required: true }]}
          >
            <InputNumber min={0.01} max={paymentTarget?.balanceDue} className="w-full" />
          </Form.Item>
          <Form.Item name="paymentDate" label="Payment Date" rules={[{ required: true }]}>
            <DatePicker className="w-full" />
          </Form.Item>
          <Form.Item name="method" label="Payment Method" rules={[{ required: true }]}>
            <Select
              options={[
                { label: "Bank Transfer", value: "bank" },
                { label: "Cheque", value: "cheque" },
                { label: "eSewa", value: "esewa" },
                { label: "Khalti", value: "khalti" },
                { label: "Cash", value: "cash" },
              ]}
            />
          </Form.Item>
          <Form.Item name="referenceNo" label="Reference / Cheque No.">
            <Input />
          </Form.Item>
          <Form.Item name="notes" label="Notes">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
