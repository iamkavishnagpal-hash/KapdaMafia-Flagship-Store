import OrderProgress from './OrderProgress';
import type { Tracking } from '@/lib/commerce/tracking-result';
import styles from './Journey.module.css';

export default function OrderStatusDetails({ data }: { data: Tracking }) {
  return <>
    <p className={styles.orderReference}>Order {data.orderId}</p>
    <p>Placed {new Date(data.createdAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}</p>
    <OrderProgress status={data.status} />
    {data.shipment && <div className={styles.trackingItems}><h3>Shipment</h3><p>Reference: {data.shipment.reference}</p>
      {data.shipment.carrierUpdate && <p>Carrier update · {({
        in_transit: 'In transit', out_for_delivery: 'Out for delivery', delivered: 'Carrier reports delivery', exception: 'Delivery exception'
      })[data.shipment.carrierUpdate.status]} · {new Date(data.shipment.carrierUpdate.occurredAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}</p>}
      {data.shipment.deliveredAt && <p>Delivered {new Date(data.shipment.deliveredAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}</p>}
    </div>}
    <div className={styles.trackingItems}><h3>Order details</h3>
      {data.items.map((i,n) => <p key={n}>{i.title} × {i.quantity}</p>)}
      <strong>Total ₹{(data.total / 100).toLocaleString('en-IN')}</strong>
    </div>
  </>;
}
