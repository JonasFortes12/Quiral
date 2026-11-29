export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: { Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json }; Returns: Json };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      allowed_email_domains: {
        Row: {
          created_at: string;
          domain: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          domain: string;
        };
        Update: {
          created_at?: string;
          domain?: string;
        };
        Relationships: [];
      };
      analyses: {
        Row: {
          created_at: string;
          frames_path: string | null;
          id: string;
          pipeline_version: string;
          practice_id: string;
          quality: NonNullable<Json>;
          series: NonNullable<Json>;
          student_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          frames_path?: string | null;
          id?: string;
          pipeline_version: string;
          practice_id: string;
          quality: NonNullable<Json>;
          series: NonNullable<Json>;
          student_id?: string;
        };
        Update: {
          created_at?: string;
          frames_path?: string | null;
          id?: string;
          pipeline_version?: string;
          practice_id?: string;
          quality?: NonNullable<Json>;
          series?: NonNullable<Json>;
          student_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "analyses_practice_id_fkey";
            columns: ["practice_id"];
            isOneToOne: false;
            referencedRelation: "practices";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "analyses_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      analysis_results: {
        Row: {
          analysis_id: string;
          criterion_id: string;
          status: Database["public"]["Enums"]["result_status"] | null;
          value: number | null;
          z: number | null;
        };
        ComputedFields: never;
        Insert: {
          analysis_id: string;
          criterion_id: string;
          status?: Database["public"]["Enums"]["result_status"] | null;
          value?: number | null;
          z?: number | null;
        };
        Update: {
          analysis_id?: string;
          criterion_id?: string;
          status?: Database["public"]["Enums"]["result_status"] | null;
          value?: number | null;
          z?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "analysis_results_analysis_id_fkey";
            columns: ["analysis_id"];
            isOneToOne: false;
            referencedRelation: "analyses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "analysis_results_criterion_id_fkey";
            columns: ["criterion_id"];
            isOneToOne: false;
            referencedRelation: "criteria";
            referencedColumns: ["id"];
          },
        ];
      };
      criteria: {
        Row: {
          event_template_high: string | null;
          event_template_low: string | null;
          expert_clip_path: string | null;
          expert_clip_start_ms: number | null;
          explanation: string;
          feedback_high: string;
          feedback_low: string;
          gesture: string | null;
          hand: Database["public"]["Enums"]["hand"];
          id: string;
          label: string;
          metric: Database["public"]["Enums"]["metric_key"];
          position: number;
          practice_id: string;
          texts_reviewed: boolean;
          tip_high: string;
          tip_low: string;
          unit: string;
        };
        ComputedFields: never;
        Insert: {
          event_template_high?: string | null;
          event_template_low?: string | null;
          expert_clip_path?: string | null;
          expert_clip_start_ms?: number | null;
          explanation: string;
          feedback_high: string;
          feedback_low: string;
          gesture?: string | null;
          hand: Database["public"]["Enums"]["hand"];
          id?: string;
          label: string;
          metric: Database["public"]["Enums"]["metric_key"];
          position?: number;
          practice_id: string;
          texts_reviewed?: boolean;
          tip_high: string;
          tip_low: string;
          unit: string;
        };
        Update: {
          event_template_high?: string | null;
          event_template_low?: string | null;
          expert_clip_path?: string | null;
          expert_clip_start_ms?: number | null;
          explanation?: string;
          feedback_high?: string;
          feedback_low?: string;
          gesture?: string | null;
          hand?: Database["public"]["Enums"]["hand"];
          id?: string;
          label?: string;
          metric?: Database["public"]["Enums"]["metric_key"];
          position?: number;
          practice_id?: string;
          texts_reviewed?: boolean;
          tip_high?: string;
          tip_low?: string;
          unit?: string;
        };
        Relationships: [
          {
            foreignKeyName: "criteria_practice_id_fkey";
            columns: ["practice_id"];
            isOneToOne: false;
            referencedRelation: "practices";
            referencedColumns: ["id"];
          },
        ];
      };
      expert_recordings: {
        Row: {
          created_at: string;
          expert_id: string;
          id: string;
          metrics: NonNullable<Json>;
          note: string;
          pipeline_version: string;
          practice_id: string;
          quality: NonNullable<Json>;
          video_path: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          expert_id?: string;
          id?: string;
          metrics: NonNullable<Json>;
          note: string;
          pipeline_version: string;
          practice_id: string;
          quality: NonNullable<Json>;
          video_path?: string | null;
        };
        Update: {
          created_at?: string;
          expert_id?: string;
          id?: string;
          metrics?: NonNullable<Json>;
          note?: string;
          pipeline_version?: string;
          practice_id?: string;
          quality?: NonNullable<Json>;
          video_path?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "expert_recordings_expert_id_fkey";
            columns: ["expert_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "expert_recordings_practice_id_fkey";
            columns: ["practice_id"];
            isOneToOne: false;
            referencedRelation: "practices";
            referencedColumns: ["id"];
          },
        ];
      };
      practices: {
        Row: {
          author_id: string;
          created_at: string;
          id: string;
          instructions: string;
          slug: string;
          status: Database["public"]["Enums"]["practice_status"];
          title: string;
          author_name: string | null;
        };
        ComputedFields: "author_name";
        Insert: {
          author_id?: string;
          created_at?: string;
          id?: string;
          instructions: string;
          slug?: string;
          status?: Database["public"]["Enums"]["practice_status"];
          title: string;
        };
        Update: {
          author_id?: string;
          created_at?: string;
          id?: string;
          instructions?: string;
          slug?: string;
          status?: Database["public"]["Enums"]["practice_status"];
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "practices_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          display_name: string | null;
          dominant_hand: Database["public"]["Enums"]["body_side"] | null;
          role: Database["public"]["Enums"]["user_role"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_name?: string | null;
          dominant_hand?: Database["public"]["Enums"]["body_side"] | null;
          role?: Database["public"]["Enums"]["user_role"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          display_name?: string | null;
          dominant_hand?: Database["public"]["Enums"]["body_side"] | null;
          role?: Database["public"]["Enums"]["user_role"];
          user_id?: string;
        };
        Relationships: [];
      };
      reference_values: {
        Row: {
          computed_at: string;
          criterion_id: string;
          mean: number;
          n: number;
          n_experts: number;
          p10: number;
          p90: number;
          pipeline_version: string;
          sd: number | null;
        };
        ComputedFields: never;
        Insert: {
          computed_at?: string;
          criterion_id: string;
          mean: number;
          n: number;
          n_experts: number;
          p10: number;
          p90: number;
          pipeline_version: string;
          sd?: number | null;
        };
        Update: {
          computed_at?: string;
          criterion_id?: string;
          mean?: number;
          n?: number;
          n_experts?: number;
          p10?: number;
          p90?: number;
          pipeline_version?: string;
          sd?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "reference_values_criterion_id_fkey";
            columns: ["criterion_id"];
            isOneToOne: false;
            referencedRelation: "criteria";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      author_name: {
        Args: {
          p: Omit<
            Database["public"]["Tables"]["practices"]["Row"],
            Database["public"]["Tables"]["practices"]["ComputedFields"]
          >;
        };
        Returns: string;
      };
      hook_before_user_created: { Args: { event: Json }; Returns: Json };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      my_role: { Args: Record<PropertyKey, never>; Returns: Database["public"]["Enums"]["user_role"] };
      recompute_reference: {
        Args: { p_pipeline_version: string; p_practice_id: string };
        Returns: {
          computed_at: string;
          criterion_id: string;
          mean: number;
          n: number;
          n_experts: number;
          p10: number;
          p90: number;
          pipeline_version: string;
          sd: number | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "reference_values";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      submit_analysis: {
        Args: { payload: Json };
        Returns: {
          analysis_id: string;
          criterion_id: string;
          status: Database["public"]["Enums"]["result_status"] | null;
          value: number | null;
          z: number | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "analysis_results";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
    };
    Enums: {
      body_side: "left" | "right";
      hand: "dominant" | "non_dominant";
      metric_key: "hand_orientation" | "thumb_index_dist";
      practice_status: "draft" | "published" | "archived";
      result_status: "low" | "within" | "high";
      user_role: "student" | "preceptor" | "admin";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    keyof (DefaultSchema["Tables"] & DefaultSchema["Views"]) | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      body_side: ["left", "right"],
      hand: ["dominant", "non_dominant"],
      metric_key: ["hand_orientation", "thumb_index_dist"],
      practice_status: ["draft", "published", "archived"],
      result_status: ["low", "within", "high"],
      user_role: ["student", "preceptor", "admin"],
    },
  },
} as const;
