export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      demo_batches: {
        Row: {
          batch_number: string
          category: string
          expiry_date: string
          generic_name: string
          id: string
          low_threshold: number
          mrp: number
          name: string
          purchase_price: number
          quantity: number
          rack: string
          supplier: string
        }
        ComputedFields: never
        Insert: {
          batch_number: string
          category: string
          expiry_date: string
          generic_name: string
          id?: string
          low_threshold?: number
          mrp: number
          name: string
          purchase_price: number
          quantity: number
          rack: string
          supplier: string
        }
        Update: {
          batch_number?: string
          category?: string
          expiry_date?: string
          generic_name?: string
          id?: string
          low_threshold?: number
          mrp?: number
          name?: string
          purchase_price?: number
          quantity?: number
          rack?: string
          supplier?: string
        }
        Relationships: []
      }
      dispenses: {
        Row: {
          batch_id: string
          batch_number: string
          created_at: string
          id: string
          medicine_name: string
          owner_id: string
          quantity: number
          reference: string
          request_id: string
          total: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          batch_number: string
          created_at?: string
          id?: string
          medicine_name: string
          owner_id?: string
          quantity: number
          reference?: string
          request_id: string
          total: number
          unit_price: number
        }
        Update: {
          batch_id?: string
          batch_number?: string
          created_at?: string
          id?: string
          medicine_name?: string
          owner_id?: string
          quantity?: number
          reference?: string
          request_id?: string
          total?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "dispenses_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "inventory_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_batches: {
        Row: {
          batch_number: string
          category: string
          created_at: string
          expiry_date: string
          generic_name: string
          id: string
          low_threshold: number
          mrp: number
          name: string
          owner_id: string
          purchase_price: number
          quantity: number
          rack: string
          supplier: string
        }
        ComputedFields: never
        Insert: {
          batch_number: string
          category: string
          created_at?: string
          expiry_date: string
          generic_name: string
          id?: string
          low_threshold?: number
          mrp: number
          name: string
          owner_id?: string
          purchase_price: number
          quantity: number
          rack: string
          supplier: string
        }
        Update: {
          batch_number?: string
          category?: string
          created_at?: string
          expiry_date?: string
          generic_name?: string
          id?: string
          low_threshold?: number
          mrp?: number
          name?: string
          owner_id?: string
          purchase_price?: number
          quantity?: number
          rack?: string
          supplier?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      dispense_stock: {
        Args: {
          p_batch_id: string
          p_quantity: number
          p_reference: string
          p_request_id: string
        }
        Returns: {
          batch_id: string
          batch_number: string
          created_at: string
          id: string
          medicine_name: string
          owner_id: string
          quantity: number
          reference: string
          request_id: string
          total: number
          unit_price: number
        }
        SetofOptions: {
          from: "*"
          to: "dispenses"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      load_sample_stock: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
