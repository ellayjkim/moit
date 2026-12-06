
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {

  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "applications": {
                  Row: {
                    "age_check_requirement": Database["public"]['Enums']["age_check_requirement"],"age_notice_acknowledged_at": string | null,"applicant_id": string,"created_at": string,"event_id": string,"id": string,"status": Database["public"]['Enums']["application_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "age_check_requirement"?: Database["public"]['Enums']["age_check_requirement"],"age_notice_acknowledged_at"?: string | null,"applicant_id": string,"created_at"?: string,"event_id": string,"id"?: string,"status"?: Database["public"]['Enums']["application_status"],"updated_at"?: string
                  }
                  Update: {
                    "age_check_requirement"?: Database["public"]['Enums']["age_check_requirement"],"age_notice_acknowledged_at"?: string | null,"applicant_id"?: string,"created_at"?: string,"event_id"?: string,"id"?: string,"status"?: Database["public"]['Enums']["application_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "applications_applicant_id_fkey"
      columns: ["applicant_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    }
                  ]
                },"event_payment_details": {
                  Row: {
                    "created_at": string,"event_id": string,"payment_instructions": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"event_id": string,"payment_instructions": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"event_id"?: string,"payment_instructions"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_payment_details_event_id_fkey"
      columns: ["event_id"]
isOneToOne: true
      referencedRelation: "events"
      referencedColumns: ["id"]
    }
                  ]
                },"events": {
                  Row: {
                    "address": string | null,"age_note": string | null,"age_policy": Database["public"]['Enums']["age_policy"],"alcohol_age_rule_applies": boolean,"application_channel": Database["public"]['Enums']["application_channel"],"application_deadline": string | null,"application_deadline_is_date_only": boolean,"application_method": Database["public"]['Enums']["application_method"],"application_open_confirmed": boolean,"application_start_at": string | null,"application_url": string | null,"applications_manually_closed_at": string | null,"approved_poster_path": string | null,"capacity_limit": number | null,"category": Database["public"]['Enums']["event_category"],"created_at": string,"data_scope": Database["public"]['Enums']["data_scope"],"description": string | null,"eligibility": Database["public"]['Enums']["event_eligibility"],"eligibility_note": string | null,"eligible_university": string | null,"end_at": string | null,"end_schedule_type": Database["public"]['Enums']["end_schedule_type"],"ended_at": string | null,"fee": number | null,"id": string,"latitude": number | null,"longitude": number | null,"organizer_id": string,"organizer_min_age": number | null,"organizer_name": string,"poster_path": string | null,"promoted_at": string | null,"published_at": string | null,"region_code": string | null,"review_note": string | null,"review_status": Database["public"]['Enums']["event_review_status"],"sns_url": string | null,"source_note": string | null,"source_url": string | null,"start_at": string | null,"status": Database["public"]['Enums']["event_status"],"title": string,"university": string | null,"updated_at": string,"venue": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"age_note"?: string | null,"age_policy"?: Database["public"]['Enums']["age_policy"],"alcohol_age_rule_applies"?: boolean,"application_channel"?: Database["public"]['Enums']["application_channel"],"application_deadline"?: string | null,"application_deadline_is_date_only"?: boolean,"application_method"?: Database["public"]['Enums']["application_method"],"application_open_confirmed"?: boolean,"application_start_at"?: string | null,"application_url"?: string | null,"applications_manually_closed_at"?: string | null,"approved_poster_path"?: string | null,"capacity_limit"?: number | null,"category": Database["public"]['Enums']["event_category"],"created_at"?: string,"data_scope": Database["public"]['Enums']["data_scope"],"description"?: string | null,"eligibility"?: Database["public"]['Enums']["event_eligibility"],"eligibility_note"?: string | null,"eligible_university"?: string | null,"end_at"?: string | null,"end_schedule_type": Database["public"]['Enums']["end_schedule_type"],"ended_at"?: string | null,"fee"?: number | null,"id"?: string,"latitude"?: number | null,"longitude"?: number | null,"organizer_id": string,"organizer_min_age"?: number | null,"organizer_name": string,"poster_path"?: string | null,"promoted_at"?: string | null,"published_at"?: string | null,"region_code"?: string | null,"review_note"?: string | null,"review_status"?: Database["public"]['Enums']["event_review_status"],"sns_url"?: string | null,"source_note"?: string | null,"source_url"?: string | null,"start_at"?: string | null,"status"?: Database["public"]['Enums']["event_status"],"title": string,"university"?: string | null,"updated_at"?: string,"venue"?: string | null
                  }
                  Update: {
                    "address"?: string | null,"age_note"?: string | null,"age_policy"?: Database["public"]['Enums']["age_policy"],"alcohol_age_rule_applies"?: boolean,"application_channel"?: Database["public"]['Enums']["application_channel"],"application_deadline"?: string | null,"application_deadline_is_date_only"?: boolean,"application_method"?: Database["public"]['Enums']["application_method"],"application_open_confirmed"?: boolean,"application_start_at"?: string | null,"application_url"?: string | null,"applications_manually_closed_at"?: string | null,"approved_poster_path"?: string | null,"capacity_limit"?: number | null,"category"?: Database["public"]['Enums']["event_category"],"created_at"?: string,"data_scope"?: Database["public"]['Enums']["data_scope"],"description"?: string | null,"eligibility"?: Database["public"]['Enums']["event_eligibility"],"eligibility_note"?: string | null,"eligible_university"?: string | null,"end_at"?: string | null,"end_schedule_type"?: Database["public"]['Enums']["end_schedule_type"],"ended_at"?: string | null,"fee"?: number | null,"id"?: string,"latitude"?: number | null,"longitude"?: number | null,"organizer_id"?: string,"organizer_min_age"?: number | null,"organizer_name"?: string,"poster_path"?: string | null,"promoted_at"?: string | null,"published_at"?: string | null,"region_code"?: string | null,"review_note"?: string | null,"review_status"?: Database["public"]['Enums']["event_review_status"],"sns_url"?: string | null,"source_note"?: string | null,"source_url"?: string | null,"start_at"?: string | null,"status"?: Database["public"]['Enums']["event_status"],"title"?: string,"university"?: string | null,"updated_at"?: string,"venue"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "events_eligible_university_fkey"
      columns: ["eligible_university"]
isOneToOne: false
      referencedRelation: "universities"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "events_organizer_id_fkey"
      columns: ["organizer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_region_code_fkey"
      columns: ["region_code"]
isOneToOne: false
      referencedRelation: "regions"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "events_university_fkey"
      columns: ["university"]
isOneToOne: false
      referencedRelation: "universities"
      referencedColumns: ["code"]
    }
                  ]
                },"favorites": {
                  Row: {
                    "created_at": string,"event_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"event_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"event_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "favorites_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "favorites_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"id": string,"interests": (Database["public"]['Enums']["event_category"])[],"nickname": string,"preferred_max_fee": number | null,"preferred_regions": (string)[],"role": Database["public"]['Enums']["profile_role"],"student_status": Database["public"]['Enums']["student_status"],"student_verified": boolean,"university": string | null,"updated_at": string,"verified_university": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id": string,"interests"?: (Database["public"]['Enums']["event_category"])[],"nickname": string,"preferred_max_fee"?: number | null,"preferred_regions"?: (string)[],"role"?: Database["public"]['Enums']["profile_role"],"student_status"?: Database["public"]['Enums']["student_status"],"student_verified"?: boolean,"university"?: string | null,"updated_at"?: string,"verified_university"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"interests"?: (Database["public"]['Enums']["event_category"])[],"nickname"?: string,"preferred_max_fee"?: number | null,"preferred_regions"?: (string)[],"role"?: Database["public"]['Enums']["profile_role"],"student_status"?: Database["public"]['Enums']["student_status"],"student_verified"?: boolean,"university"?: string | null,"updated_at"?: string,"verified_university"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_university_fkey"
      columns: ["university"]
isOneToOne: false
      referencedRelation: "universities"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "profiles_verified_university_fkey"
      columns: ["verified_university"]
isOneToOne: false
      referencedRelation: "universities"
      referencedColumns: ["code"]
    }
                  ]
                },"regions": {
                  Row: {
                    "code": string,"group_code": string,"is_active": boolean,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"group_code": string,"is_active"?: boolean,"name": string
                  }
                  Update: {
                    "code"?: string,"group_code"?: string,"is_active"?: boolean,"name"?: string
                  }
                  Relationships: [

                  ]
                },"universities": {
                  Row: {
                    "code": string,"is_active": boolean,"name": string,"parent_code": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"is_active"?: boolean,"name": string,"parent_code"?: string | null
                  }
                  Update: {
                    "code"?: string,"is_active"?: boolean,"name"?: string,"parent_code"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "universities_parent_code_fkey"
      columns: ["parent_code"]
isOneToOne: false
      referencedRelation: "universities"
      referencedColumns: ["code"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "g1_admin_review_queue":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"g1_approved_poster":
{ Args: { "event_id": string }; Returns: string
                           },
"g1_bind_approved_poster":
{ Args: { "actor_id": string,"derivative": string,"event_id": string,"expected_version": string,"original": string }; Returns: string
                           },
"g1_bind_original":
{ Args: { "event_id": string,"object_name": string }; Returns: string
                           },
"g1_can_upload_original":
{ Args: { "object_name": string }; Returns: boolean
                           },
"g1_catalog":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"g1_chat_access":
{ Args: { "event_id": string }; Returns: Json
                           },
"g1_claim_poster_analysis":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"g1_complete_profile":
{ Args: { "birth_date": string,"nickname": string }; Returns: Json
                           },
"g1_correct_birth_date":
{ Args: { "new_date": string }; Returns: Json
                           },
"g1_get_birth_date":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"g1_get_event_candidate":
{ Args: { "event_id": string }; Returns: Json
                           },
"g1_get_payment_details":
{ Args: { "event_id": string }; Returns: Json
                           },
"g1_get_profile":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"g1_insert_application":
{ Args: { "acknowledged": boolean,"applicant_id": string,"checked_age": Database["public"]['Enums']["age_check_requirement"],"event_id": string,"expected_birth_version": string,"expected_event_version": string,"expected_profile_version": string }; Returns: Json
                           },
"g1_list_applications":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"g1_list_event_candidates":
{ Args: { "after_id"?: string,"bounds"?: (number)[],"category"?: Database["public"]['Enums']["event_category"],"date_from"?: string,"date_to"?: string,"page_size"?: number,"q"?: string,"regions"?: (string)[] }; Returns: Json
                           },
"g1_list_favorites":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"g1_list_organizer_applicants":
{ Args: { "event_id": string }; Returns: Json
                           },
"g1_manage_application":
{ Args: { "action": string,"application_id": string }; Returns: Json
                           },
"g1_organizer_events":
{ Args: { "event_id"?: string }; Returns: Json
                           },
"g1_review_poster":
{ Args: { "event_id": string }; Returns: Json
                           },
"g1_save_event_draft":
{ Args: { "event_id": string,"patch": Json }; Returns: string
                           },
"g1_set_application_closure":
{ Args: { "closed": boolean,"event_id": string }; Returns: Json
                           },
"g1_set_favorite":
{ Args: { "event_id": string,"saved": boolean }; Returns: Json
                           },
"g1_transition_event":
{ Args: { "action": string,"event_id": string,"reason"?: string }; Returns: Json
                           },
"g1_update_profile":
{ Args: { "patch": Json }; Returns: Json
                           }
          }
          Enums: {
            "age_check_requirement": "none"|"onsite_id_required","age_policy": "unrestricted"|"restricted"|"unknown","application_channel": "internal"|"external"|"none"|"unknown","application_method": "walk_in"|"advance"|"inquiry"|"unknown","application_status": "submitted"|"accepted"|"rejected"|"canceled","data_scope": "live"|"demo"|"internal","end_schedule_type": "scheduled"|"undecided"|"ongoing","event_category": "one_day_pub"|"university_pub"|"festival"|"performance"|"exhibition"|"flea_market"|"other","event_eligibility": "public"|"students_only"|"specific_university"|"unknown","event_review_status": "draft"|"pending"|"approved"|"rejected"|"suspended","event_status": "active"|"changed"|"canceled"|"ended","profile_role": "user"|"admin","student_status": "student"|"non_student"|"unknown"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {

          }
        },"public": {
          Enums: {
            "age_check_requirement": ["none", "onsite_id_required"],"age_policy": ["unrestricted", "restricted", "unknown"],"application_channel": ["internal", "external", "none", "unknown"],"application_method": ["walk_in", "advance", "inquiry", "unknown"],"application_status": ["submitted", "accepted", "rejected", "canceled"],"data_scope": ["live", "demo", "internal"],"end_schedule_type": ["scheduled", "undecided", "ongoing"],"event_category": ["one_day_pub", "university_pub", "festival", "performance", "exhibition", "flea_market", "other"],"event_eligibility": ["public", "students_only", "specific_university", "unknown"],"event_review_status": ["draft", "pending", "approved", "rejected", "suspended"],"event_status": ["active", "changed", "canceled", "ended"],"profile_role": ["user", "admin"],"student_status": ["student", "non_student", "unknown"]
          }
        }
} as const
