import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Store } from '../stores/store.entity.js';

export const MARKETING_VISIT_CRITERIA = [
  { id: 'storefront', label: 'Clean and inviting storefront' },
  { id: 'carryout', label: 'Carryout area' },
  { id: 'promotions', label: 'Promotional materials being distributed' },
  { id: 'uniforms', label: 'Proper uniforms' },
  { id: 'cartops', label: 'Approved and lit cartops' },
  { id: 'hot-bags', label: 'Hot bags are clean' },
  { id: 'products', label: 'Great products' },
  { id: 'telephone', label: 'Clear telephone and upselling instructions' },
  { id: 'service', label: 'Courteous service in French and English' },
  { id: 'hustle', label: 'Team is hustling' },
] as const;

export type MarketingVisitResult = 'coached' | 'pass' | 'setback';

export interface MarketingVisitAnswer {
  criterionId: (typeof MARKETING_VISIT_CRITERIA)[number]['id'];
  label: string;
  result: MarketingVisitResult;
  notes: string;
}

@Entity('marketing_visits')
export class MarketingVisit {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Store, { eager: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'storeId' })
  store: Store;

  @Column()
  storeId: number;

  @Column({ type: 'json' })
  answers: MarketingVisitAnswer[];

  @Column({ type: 'int' })
  score: number;

  @Column()
  submittedById: string;

  @Column()
  submittedByName: string;

  @CreateDateColumn()
  createdAt: Date;
}
